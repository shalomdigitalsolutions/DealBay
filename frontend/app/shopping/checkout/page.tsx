"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, ShieldCheck, Tag, Truck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatINR, INDIAN_CITIES, INDIAN_STATES } from "@/lib/utilities";

function CheckoutContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const qc = useQueryClient();

  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.mobile || "");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [pincode, setPincode] = useState("500081");
  const [deliveryMethod, setDeliveryMethod] = useState<"standard" | "express">("standard");
  const [paymentMethod, setPaymentMethod] = useState<"razorpay_upi" | "razorpay_card" | "razorpay_netbanking">("razorpay_upi");
  const [couponCode, setCouponCode] = useState(sp.get("coupon") || "");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<{ order_number: string; total_amount: string } | null>(null);
  const [err, setErr] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: addresses } = useQuery({
    queryKey: ["user-addresses", user?.id],
    queryFn: () =>
      api.get<{ id: number; label: string; full_name: string; address_line1: string; city: string; state: string; pincode: string }[]>(
        "/users/addresses/"
      ),
    enabled: Boolean(user),
  });

  const { data: cart } = useQuery({
    queryKey: ["shopping-cart", user?.id],
    queryFn: () => api.get<{ subtotal: string; item_count: number }>("/shopping/cart/"),
    enabled: Boolean(user),
  });

  const subtotalNum = Number(cart?.subtotal || 0);
  const shippingFee = deliveryMethod === "express" ? 99 : subtotalNum >= 999 || subtotalNum === 0 ? 0 : 49;
  const totalPayable = Math.max(1, subtotalNum - couponDiscount + shippingFee);

  const handleApplyCoupon = async () => {
    setCouponMsg("");
    try {
      const res = await api.post<{ code: string; discount_amount: string }>(
        "/shopping/coupons/validate/",
        { code: couponCode, subtotal: String(subtotalNum) }
      );
      setCouponCode(res.code);
      setCouponDiscount(Number(res.discount_amount));
      setCouponMsg(`Applied ${res.code}: -${formatINR(res.discount_amount)}`);
    } catch (e: unknown) {
      setCouponDiscount(0);
      setCouponMsg(e instanceof Error ? e.message : "Invalid coupon.");
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setProcessing(true);
    try {
      const payload = {
        ...(selectedAddressId
          ? { address_id: selectedAddressId }
          : {
              shipping_address: {
                full_name: fullName || user?.full_name,
                phone: phone || user?.mobile,
                address_line1: line1,
                city,
                state,
                pincode,
              },
            }),
        delivery_method: deliveryMethod,
        payment_method: paymentMethod,
        coupon_code: couponDiscount > 0 ? couponCode : "",
      };

      const order = await api.post<{ id: number; order_number: string; total_amount: string }>(
        "/shopping/orders/",
        payload
      );
      const paymentInit = await api.post<{ razorpay: { order_id: string } }>("/payments/create/", {
        module: "shopping",
        target_type: "order",
        target_id: order.id,
      });

      await api.post("/payments/verify/", {
        razorpay_order_id: paymentInit.razorpay.order_id,
        sandbox_confirm: true,
      });

      await qc.invalidateQueries({ queryKey: ["cart-summary"] });
      await qc.invalidateQueries({ queryKey: ["shopping-cart"] });
      setConfirmedOrder(order);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : "Checkout failed.");
    } finally {
      setProcessing(false);
    }
  };

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-extrabold text-[#123B63]">Sign in to Complete Checkout</h1>
          <p className="mt-1 text-sm text-slate-600">Use your common DealBay account to place and track your order.</p>
          <button onClick={() => router.push("/login?next=/shopping/checkout")} className="dealbay-btn-primary mt-5 w-full">
            Login / Register
          </button>
        </div>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
          <h1 className="mt-3 text-2xl font-extrabold text-[#123B63]">Order Confirmed!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Order <strong>{confirmedOrder.order_number}</strong> for <strong>{formatINR(confirmedOrder.total_amount)}</strong>{" "}
            has been verified via Razorpay Test Mode.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/shopping/account/orders" className="dealbay-btn-primary">
              Track &amp; View Order
            </Link>
            <Link href="/shopping" className="dealbay-btn-secondary">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <h1 className="text-xl font-extrabold text-[#123B63] sm:text-2xl">DealBay Shopping Checkout</h1>

      <form onSubmit={handleCheckout} className="mt-5 grid grid-cols-1 gap-6 sm:mt-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-5 sm:space-y-6 lg:col-span-8">
          {/* Step 1: Delivery Address */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-[#123B63]">1. Delivery Address</h2>
            {addresses && addresses.length > 0 && (
              <div className="mt-3 space-y-2">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm ${
                      selectedAddressId === a.id ? "border-[#1769AA] bg-[#EAF3FC]/50" : "border-slate-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="addr"
                      checked={selectedAddressId === a.id}
                      onChange={() => setSelectedAddressId(a.id)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-bold text-slate-900">{a.label} — {a.full_name}</p>
                      <p className="text-xs text-slate-600">{a.address_line1}, {a.city}, {a.state} - {a.pincode}</p>
                    </div>
                  </label>
                ))}
                <button type="button" onClick={() => setSelectedAddressId(null)} className="text-xs font-bold text-[#1769AA] hover:underline">
                  + Enter a new delivery address
                </button>
              </div>
            )}

            {!selectedAddressId && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Recipient Full Name" className="dealbay-input" />
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit Mobile" className="dealbay-input" />
                <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Flat / House / Street / Landmark" className="dealbay-input sm:col-span-2" />
                <select value={city} onChange={(e) => setCity(e.target.value)} className="dealbay-input">
                  {INDIAN_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={state} onChange={(e) => setState(e.target.value)} className="dealbay-input">
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input required value={pincode} onChange={(e) => setPincode(e.target.value)} maxLength={6} placeholder="6-digit PIN Code" className="dealbay-input" />
              </div>
            )}
          </div>

          {/* Step 2: Delivery Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#123B63]">
              <Truck className="h-5 w-5 text-[#1769AA]" /> 2. Delivery Method
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 text-sm ${deliveryMethod === "standard" ? "border-[#1769AA] bg-[#EAF3FC]/40" : "border-slate-200"}`}>
                <div className="flex items-center gap-2">
                  <input type="radio" checked={deliveryMethod === "standard"} onChange={() => setDeliveryMethod("standard")} />
                  <div>
                    <p className="font-bold">Standard Delivery</p>
                    <p className="text-xs text-slate-500">3–5 business days</p>
                  </div>
                </div>
                <span className="font-bold text-emerald-700">{subtotalNum >= 999 ? "FREE" : "₹49"}</span>
              </label>
              <label className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 text-sm ${deliveryMethod === "express" ? "border-[#1769AA] bg-[#EAF3FC]/40" : "border-slate-200"}`}>
                <div className="flex items-center gap-2">
                  <input type="radio" checked={deliveryMethod === "express"} onChange={() => setDeliveryMethod("express")} />
                  <div>
                    <p className="font-bold">Express Priority</p>
                    <p className="text-xs text-slate-500">1–2 business days</p>
                  </div>
                </div>
                <span className="font-bold text-[#123B63]">₹99</span>
              </label>
            </div>
          </div>

          {/* Step 3: Payment Method */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#123B63]">
              <CreditCard className="h-5 w-5 text-[#1769AA]" /> 3. Payment Method (Razorpay Test Mode)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                { id: "razorpay_upi", label: "UPI (GPay / PhonePe / BHIM)" },
                { id: "razorpay_card", label: "Credit / Debit Card" },
                { id: "razorpay_netbanking", label: "Netbanking" },
              ].map((pm) => (
                <label
                  key={pm.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-xs font-bold ${
                    paymentMethod === pm.id ? "border-[#1769AA] bg-[#EAF3FC]/50 text-[#123B63]" : "border-slate-200 text-slate-700"
                  }`}
                >
                  <input type="radio" checked={paymentMethod === pm.id} onChange={() => setPaymentMethod(pm.id as typeof paymentMethod)} />
                  <span>{pm.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-32 lg:col-span-4">
          <h2 className="text-lg font-extrabold text-[#123B63]">Order Summary</h2>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Coupon code" className="dealbay-input min-w-0 pl-8 text-xs uppercase" />
            </div>
            <button type="button" onClick={handleApplyCoupon} className="dealbay-btn-secondary shrink-0 px-3 text-xs">Apply</button>
          </div>
          {couponMsg && <p className="text-xs font-semibold text-[#1769AA]">{couponMsg}</p>}

          <div className="space-y-2 border-y border-slate-100 py-4 text-sm">
            <div className="flex justify-between">
              <span>Items ({cart?.item_count || 0})</span>
              <span className="font-semibold">{formatINR(subtotalNum)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon Discount</span>
                <span className="font-semibold">- {formatINR(couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery</span>
              <span>{shippingFee === 0 ? "FREE" : formatINR(shippingFee)}</span>
            </div>
          </div>

          <div className="flex justify-between text-lg font-extrabold text-[#123B63]">
            <span>Payable Total</span>
            <span>{formatINR(totalPayable)}</span>
          </div>

          <div className="rounded-xl bg-[#EAF3FC] p-3 text-xs text-[#123B63]">
            <ShieldCheck className="mb-1 inline h-4 w-4 text-[#1769AA]" /> Signature verified securely on Django backend.
          </div>

          {err && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{err}</div>}

          <button type="submit" disabled={processing || !cart?.item_count} className="dealbay-btn-primary w-full py-3">
            {processing ? "Verifying Payment..." : `Pay ${formatINR(totalPayable)} & Confirm`}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ShoppingCheckoutPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
