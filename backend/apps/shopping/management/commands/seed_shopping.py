from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User, UserProfile, UserRole
from apps.accounts.services import ensure_default_roles
from apps.common.models import ApprovalStatus
from apps.moderation.services import upsert_submission
from apps.shopping.models import Coupon, Product, ProductCategory, ProductImage, SellerProfile

DEMO_PASSWORD = "DealBay@Demo2026"

CATEGORIES = [
    ("Mobiles", "mobiles", "Smartphone", "/images/shopping/categories/mobiles.jpg", 1),
    ("Electronics", "electronics", "Cpu", "/images/shopping/categories/electronics.jpg", 2),
    ("Laptops", "laptops", "Laptop", "/images/shopping/categories/laptops.jpg", 3),
    ("Fashion", "fashion", "Sparkles", "/images/shopping/categories/fashion.jpg", 4),
    ("Men's Clothing", "mens-clothing", "Shirt", "/images/shopping/categories/mens-fashion.jpg", 5),
    ("Women's Clothing", "womens-clothing", "Heart", "/images/shopping/categories/womens-fashion.jpg", 6),
    ("Sarees & Ethnic Wear", "sarees", "Sparkles", "/images/shopping/categories/sarees.jpg", 7),
    ("Footwear", "footwear", "Footprints", "/images/shopping/categories/footwear.jpg", 8),
    ("Home & Kitchen", "home-kitchen", "Utensils", "/images/shopping/categories/home-kitchen.jpg", 9),
    ("Grocery", "grocery", "Leaf", "/images/shopping/categories/grocery.jpg", 10),
    ("Beauty & Personal Care", "beauty", "Sparkles", "/images/shopping/categories/beauty.jpg", 11),
    ("Furniture", "furniture", "Armchair", "/images/shopping/categories/furniture.jpg", 12),
    ("Sports & Fitness", "sports", "Dumbbell", "/images/shopping/categories/sports.jpg", 13),
    ("Books & Stationery", "books", "BookOpen", "/images/shopping/categories/books.jpg", 14),
]

SELLERS = [
    ("seller@dealbay.local", "9000000003", "Meera Nair", "Deccan Smart Retail", "deccan-smart-retail", "Bengaluru", "Karnataka", "36AABCU9603R1ZM", "Curated electronics, smartphones, and daily essentials with verified warranty.", "/images/shopping/sellers/deccan-smart-retail.jpg"),
    ("hyd.electronics@dealbay.local", "9000000021", "Srinivas Rao", "Hyderabad Electronics Hub", "hyderabad-electronics-hub", "Hyderabad", "Telangana", "36HYDEL1234A1Z9", "Authorized regional retail partner for laptops, audio gear, and smartwatches.", "/images/shopping/sellers/hyderabad-electronics-hub.jpg"),
    ("lakshmi.handlooms@dealbay.local", "9000000022", "Padma Devi", "Sri Lakshmi Handlooms", "sri-lakshmi-handlooms", "Warangal", "Telangana", "36SLHND5678B1Z2", "Authentic Pochampally Ikat, Gadwal silk-cotton sarees, and Kalamkari crafts.", "/images/shopping/sellers/sri-lakshmi-handlooms.jpg"),
    ("telangana.home@dealbay.local", "9000000023", "Ramesh Goud", "Telangana Home Essentials", "telangana-home-essentials", "Secunderabad", "Telangana", "36THESS9012C1Z4", "Modern kitchen appliances, tri-ply cookware, furniture, and organic staples.", "/images/shopping/sellers/telangana-home-essentials.jpg"),
    ("southindia.fashion@dealbay.local", "9000000024", "Divya Krishnan", "South India Fashion Store", "south-india-fashion-store", "Chennai", "Tamil Nadu", "33SIFSH3456D1Z7", "Contemporary Indian ethnic wear, formal menswear, footwear, and beauty care.", "/images/shopping/sellers/south-india-fashion-store.jpg"),
]

PRODUCTS_DATA = [
    # Mobiles (4)
    ("AeroPulse 5G Smartphone (128GB, Midnight Blue)", "aeropulse-5g-128gb", "AeroPulse", "mobiles", "deccan-smart-retail", "12999", "16999", 35, "Bengaluru", "Karnataka", "/images/shopping/products/aeropulse-5g-128gb.jpg", True, True, False, 4.6, 142, {"Display": "6.6-inch FHD+ 120Hz AMOLED", "Processor": "Octa-Core 5G 6nm", "Battery": "5000 mAh 33W Fast Charge", "Warranty": "1 Year Brand Warranty"}, [{"name": "Storage", "options": ["128GB", "256GB"]}, {"name": "Color", "options": ["Midnight Blue", "Graphite"]}]),
    ("Vayu M35 5G AMOLED Edition (8GB/128GB)", "vayu-m35-5g-amoled", "VayuTech", "mobiles", "hyderabad-electronics-hub", "15499", "20999", 28, "Hyderabad", "Telangana", "/images/shopping/products/vayu-m35-5g-amoled.jpg", True, True, False, 4.7, 98, {"Display": "6.5-inch sAMOLED 120Hz", "Camera": "50MP OIS Triple Camera", "Battery": "6000 mAh", "OS": "Android 15"}, [{"name": "Storage", "options": ["128GB", "256GB"]}]),
    ("Nava Nord Lite 5G (108MP Camera, Mint)", "nava-nord-lite-5g", "NavaMobile", "mobiles", "hyderabad-electronics-hub", "17999", "21999", 24, "Hyderabad", "Telangana", "/images/shopping/products/nava-nord-lite-5g.jpg", False, True, False, 4.5, 76, {"Camera": "108MP Main + 16MP Selfie", "Charging": "67W SuperCharge", "RAM": "8GB LPDDR4X"}, [{"name": "Color", "options": ["Mint Green", "Obsidian"]}]),
    ("BharatFone Breeze 4G Dual-SIM Senior Friendly", "bharatfone-breeze-4g", "BharatFone", "mobiles", "deccan-smart-retail", "3499", "4499", 55, "Pune", "Maharashtra", "/images/shopping/products/bharatfone-breeze-4g.jpg", False, False, False, 4.3, 44, {"Screen": "5.5-inch HD", "Battery": "4000 mAh", "Language": "22 Indian Languages"}, []),

    # Electronics & Laptops (5)
    ("SoundCraft Studio Wireless ANC Headphones", "soundcraft-anc-headphones", "SoundCraft", "electronics", "deccan-smart-retail", "2499", "3999", 50, "Hyderabad", "Telangana", "/images/shopping/products/soundcraft-anc-headphones.jpg", True, True, False, 4.7, 210, {"ANC": "Active Noise Cancellation -35dB", "Playback": "45 Hours Battery", "Bluetooth": "v5.3 Dual Pairing"}, [{"name": "Color", "options": ["Matte Black", "Slate Blue"]}]),
    ("IndiBook Pro 14\" Ultrabook Laptop (16GB/512GB)", "indibook-pro-14-laptop", "IndiBook", "laptops", "hyderabad-electronics-hub", "46999", "56999", 14, "Hyderabad", "Telangana", "/images/shopping/products/indibook-pro-14-laptop.jpg", True, True, False, 4.8, 63, {"CPU": "13th Gen Core i5", "RAM": "16GB DDR5", "Storage": "512GB NVMe SSD", "Weight": "1.38 kg"}, [{"name": "RAM", "options": ["16GB", "32GB"]}]),
    ("PulseFit AMOLED Calling Smartwatch", "pulsefit-amoled-watch", "PulseFit", "electronics", "hyderabad-electronics-hub", "2199", "4499", 64, "Hyderabad", "Telangana", "/images/shopping/products/pulsefit-amoled-watch.jpg", True, True, False, 4.5, 185, {"Display": "1.43-inch Always-On AMOLED", "Resistance": "IP68 Water Resistant", "Sensors": "SpO2, HR, Sleep"}, [{"name": "Strap", "options": ["Navy Silicone", "Steel Mesh"]}]),
    ("Tarang 60W Bluetooth Home Soundbar", "tarang-60w-soundbar", "Tarang Audio", "electronics", "deccan-smart-retail", "3999", "6999", 20, "Bengaluru", "Karnataka", "/images/shopping/products/tarang-60w-soundbar.jpg", False, False, False, 4.4, 52, {"Output": "60W RMS 2.1 Channel", "Connectivity": "HDMI ARC, Optical, BT 5.3"}, []),
    ("VayuPods Pro ANC True Wireless Earbuds", "vayupods-pro-anc", "VayuTech", "electronics", "hyderabad-electronics-hub", "1499", "2999", 80, "Hyderabad", "Telangana", "/images/shopping/products/vayupods-pro-anc.jpg", True, True, False, 4.6, 315, {"ANC": "Hybrid 32dB ANC", "Battery": "38 Hours Total with Case", "Charging": "USB-C Fast Charge"}, [{"name": "Color", "options": ["Arctic White", "Deep Blue"]}]),

    # Sarees, Women's Clothing & Fashion (5)
    ("Pochampally Ikat Pure Cotton-Silk Saree", "pochampally-ikat-saree", "Telangana Looms", "sarees", "sri-lakshmi-handlooms", "2899", "4299", 24, "Warangal", "Telangana", "/images/shopping/products/pochampally-ikat-saree.jpg", True, True, True, 4.9, 134, {"Weave": "Authentic Handloom Pochampally Ikat", "Length": "5.5m Saree + 0.8m Blouse", "Fabric": "Cotton-Silk Blend"}, [{"name": "Color", "options": ["Royal Blue & Gold", "Peacock Teal"]}]),
    ("Gadwal Handloom Zari Border Silk Saree", "gadwal-zari-saree", "Sri Lakshmi Handlooms", "sarees", "sri-lakshmi-handlooms", "5499", "7999", 16, "Warangal", "Telangana", "/images/shopping/products/gadwal-zari-saree.jpg", False, True, True, 4.8, 89, {"Origin": "Gadwal, Telangana", "Border": "Temple Zari Kuttu Border", "Care": "Dry Clean Recommended"}, [{"name": "Color", "options": ["Crimson Gold", "Mustard Maroon"]}]),
    ("Machilipatnam Kalamkari Block-Print Kurti Set", "kalamkari-kurti-set", "KalaWeave", "womens-clothing", "sri-lakshmi-handlooms", "1399", "2199", 40, "Vijayawada", "Andhra Pradesh", "/images/shopping/products/kalamkari-kurti-set.jpg", True, False, True, 4.6, 67, {"Craft": "Natural Dye Kalamkari", "Fabric": "100% Combed Cotton", "Includes": "Kurti + Palazzo"}, [{"name": "Size", "options": ["S", "M", "L", "XL"]}]),
    ("Banarasi Handwoven Festive Silk Dupatta", "banarasi-festive-dupatta", "KalaWeave", "fashion", "south-india-fashion-store", "1199", "1999", 35, "Chennai", "Tamil Nadu", "/images/shopping/products/banarasi-festive-dupatta.jpg", False, False, True, 4.5, 41, {"Length": "2.4 meters", "Pattern": "Meenakari Jacquard"}, []),
    ("SouthLoom Everyday Cotton Kurti & Pant", "southloom-cotton-kurti", "SouthLoom", "womens-clothing", "south-india-fashion-store", "899", "1499", 48, "Chennai", "Tamil Nadu", "/images/shopping/products/southloom-cotton-kurti.jpg", False, True, False, 4.4, 112, {"Fabric": "Breathable Pure Cotton", "Fit": "Regular Straight Cut"}, [{"name": "Size", "options": ["S", "M", "L", "XL", "XXL"]}]),

    # Men's Clothing (4)
    ("Deccan Linen Men's Tailored Formal Shirt", "deccan-linen-shirt", "Deccan Stitch", "mens-clothing", "south-india-fashion-store", "999", "1599", 60, "Chennai", "Tamil Nadu", "/images/shopping/products/deccan-linen-shirt.jpg", True, True, False, 4.6, 94, {"Fabric": "60% Linen, 40% Cotton", "Fit": "Tailored Slim", "Collar": "Spread Collar"}, [{"name": "Size", "options": ["38", "40", "42", "44"]}]),
    ("Utsav Handloom Cotton Festive Kurta", "utsav-cotton-kurta", "Telangana Looms", "mens-clothing", "sri-lakshmi-handlooms", "1149", "1799", 38, "Hyderabad", "Telangana", "/images/shopping/products/utsav-cotton-kurta.jpg", False, True, True, 4.7, 58, {"Fabric": "Slub Handloom Cotton", "Occasion": "Festive & Casual"}, [{"name": "Size", "options": ["M", "L", "XL", "XXL"]}]),
    ("MetroFit Stretch Twill Chinos", "metrofit-stretch-chinos", "MetroFit", "mens-clothing", "south-india-fashion-store", "1099", "1899", 45, "Bengaluru", "Karnataka", "/images/shopping/products/metrofit-stretch-chinos.jpg", False, False, False, 4.4, 73, {"Fabric": "98% Cotton, 2% Elastane", "Wash": "Machine Wash"}, [{"name": "Waist", "options": ["30", "32", "34", "36"]}]),
    ("Coastal Classic Cotton Pique Polo T-Shirt", "coastal-pique-polo", "Coastal Wear", "mens-clothing", "south-india-fashion-store", "699", "1199", 70, "Visakhapatnam", "Andhra Pradesh", "/images/shopping/products/coastal-pique-polo.jpg", True, False, False, 4.5, 108, {"GSM": "220 GSM Combed Cotton", "Collar": "Ribbed Polo"}, [{"name": "Size", "options": ["S", "M", "L", "XL"]}]),

    # Footwear (3)
    ("VegaStride Cushion Running Sneakers", "vegastride-running-shoes", "VegaStride", "footwear", "south-india-fashion-store", "1699", "2999", 42, "Chennai", "Tamil Nadu", "/images/shopping/products/vegastride-running-shoes.jpg", True, True, False, 4.6, 129, {"Sole": "EVA High-Rebound Foam", "Upper": "Breathable Knit Mesh"}, [{"name": "UK Size", "options": ["7", "8", "9", "10", "11"]}]),
    ("Heritage Artisanal Leather Kolhapuri Sandals", "artisanal-kolhapuri-sandals", "Deccan Craft", "footwear", "sri-lakshmi-handlooms", "899", "1499", 30, "Pune", "Maharashtra", "/images/shopping/products/artisanal-kolhapuri-sandals.jpg", False, False, True, 4.7, 64, {"Craft": "Hand-Stitched Natural Leather", "Sole": "Cushioned Anti-Skid"}, [{"name": "UK Size", "options": ["7", "8", "9", "10"]}]),
    ("AeroWalk Everyday Slip-On Loafers", "aerowalk-slip-on-loafers", "AeroWalk", "footwear", "south-india-fashion-store", "1199", "1999", 34, "Bengaluru", "Karnataka", "/images/shopping/products/aerowalk-slip-on-loafers.jpg", False, False, False, 4.3, 47, {"Weight": "Ultra-light 240g", "Insole": "Memory Foam"}, [{"name": "UK Size", "options": ["7", "8", "9", "10"]}]),

    # Home & Kitchen + Furniture (6)
    ("KitchenMate 750W Mixer Grinder & Kettle Combo", "kitchenmate-750w-combo", "KitchenMate", "home-kitchen", "telangana-home-essentials", "3499", "5299", 22, "Secunderabad", "Telangana", "/images/shopping/products/kitchenmate-750w-combo.jpg", True, True, False, 4.7, 156, {"Motor": "750W Copper Motor", "Jars": "3 Stainless Steel Jars + 1.5L Kettle", "Warranty": "2 Years"}, []),
    ("FrostGuard 260L Double-Door Inverter Refrigerator", "frostguard-260l-fridge", "FrostGuard", "home-kitchen", "telangana-home-essentials", "24499", "31999", 10, "Hyderabad", "Telangana", "/images/shopping/products/frostguard-260l-fridge.jpg", True, True, False, 4.6, 39, {"Capacity": "260 Litres", "Rating": "3 Star Digital Inverter", "Installation": "Free Brand Demo"}, []),
    ("SuryaBrew 1.5L Stainless Steel Electric Kettle", "suryabrew-electric-kettle", "SuryaBrew", "home-kitchen", "telangana-home-essentials", "799", "1399", 65, "Secunderabad", "Telangana", "/images/shopping/products/suryabrew-electric-kettle.jpg", False, True, False, 4.5, 204, {"Power": "1500W Rapid Boil", "Safety": "Auto Cut-Off Dry Boil"}, []),
    ("Narmada Tri-Ply Stainless Steel Cookware 3-Pc Set", "narmada-triply-cookware", "Narmada Kitchen", "home-kitchen", "telangana-home-essentials", "2799", "4199", 28, "Vijayawada", "Andhra Pradesh", "/images/shopping/products/narmada-triply-cookware.jpg", False, False, False, 4.8, 72, {"Construction": "3-Layer Food-Grade 304 Steel", "Compatibility": "Gas & Induction"}, []),
    ("Deccan Craft Solid Teak 3-Seater Sofa Set", "deccan-teak-sofa-set", "Deccan Timber", "furniture", "telangana-home-essentials", "21999", "29999", 6, "Hyderabad", "Telangana", "/images/shopping/products/deccan-teak-sofa-set.jpg", False, True, False, 4.7, 29, {"Frame": "Seasoned Indian Teak Wood", "Upholstery": "High-Density 40D Foam"}, []),
    ("Sheesham Wood Work-From-Home Study Desk", "sheesham-study-desk", "Deccan Timber", "furniture", "telangana-home-essentials", "8499", "12499", 12, "Secunderabad", "Telangana", "/images/shopping/products/sheesham-study-desk.jpg", False, False, False, 4.6, 48, {"Material": "Solid Sheesham Hardwood", "Dimensions": "120 x 60 x 75 cm"}, []),

    # Handloom Decor & Organic Grocery (5)
    ("Pembarthi Handcrafted Brass Temple Diya Pair", "pembarthi-brass-diya", "Telangana Artisans", "home-kitchen", "sri-lakshmi-handlooms", "1299", "1899", 30, "Warangal", "Telangana", "/images/shopping/products/pembarthi-brass-diya.jpg", False, False, True, 4.9, 54, {"Craft": "GI-Tagged Pembarthi Brasswork", "Weight": "850g Pair"}, []),
    ("Nilgiri Organic Cold-Pressed Spice & Honey Box", "nilgiri-organic-box", "Nilgiri Harvest", "grocery", "telangana-home-essentials", "749", "1099", 80, "Kochi", "Kerala", "/images/shopping/products/nilgiri-organic-box.jpg", True, True, True, 4.8, 118, {"Contents": "Turmeric, Black Pepper, Cardamom & Forest Honey", "Certification": "NPOP Organic"}, []),
    ("Araku Valley Raw Tribal Forest Honey (500g)", "araku-forest-honey-500g", "Araku Naturals", "grocery", "telangana-home-essentials", "449", "599", 90, "Visakhapatnam", "Andhra Pradesh", "/images/shopping/products/araku-forest-honey-500g.jpg", False, True, True, 4.8, 162, {"Origin": "Araku Valley, Eastern Ghats", "Purity": "100% Unprocessed Raw"}, []),
    ("Telangana Aged Organic Sona Masoori Rice (10kg)", "organic-sona-masoori-10kg", "Rythu Harvest", "grocery", "telangana-home-essentials", "799", "999", 60, "Karimnagar", "Telangana", "/images/shopping/products/organic-sona-masoori-10kg.jpg", False, True, True, 4.7, 139, {"Weight": "10 kg Pack", "Age": "12-Month Naturally Aged"}, []),
    ("Wood-Pressed Cold Groundnut Cooking Oil (2L)", "wood-pressed-groundnut-oil", "Rythu Harvest", "grocery", "telangana-home-essentials", "649", "849", 45, "Guntur", "Andhra Pradesh", "/images/shopping/products/wood-pressed-groundnut-oil.jpg", False, False, True, 4.6, 84, {"Extraction": "Traditional Lakdi Ghani", "Volume": "2 Litres"}, []),

    # Beauty, Sports, Books (4)
    ("KayaVeda Kumkumadi Saffron Radiance Serum (30ml)", "kayaveda-kumkumadi-serum", "KayaVeda", "beauty", "south-india-fashion-store", "599", "899", 55, "Bengaluru", "Karnataka", "/images/shopping/products/kayaveda-kumkumadi-serum.jpg", True, True, False, 4.7, 146, {"Key Ingredient": "Kashmiri Saffron & Manjistha", "Type": "All Skin Types, Paraben Free"}, []),
    ("KayaVeda Bhringraj & Amla Hair Fall Rescue Kit", "kayaveda-bhringraj-kit", "KayaVeda", "beauty", "south-india-fashion-store", "499", "799", 65, "Chennai", "Tamil Nadu", "/images/shopping/products/kayaveda-bhringraj-kit.jpg", False, False, False, 4.5, 92, {"Includes": "250ml Shampoo + 100ml Oil"}, []),
    ("FitBharat Home Gym Yoga Mat & 5kg Dumbbell Kit", "fitbharat-yoga-dumbbell-kit", "FitBharat", "sports", "deccan-smart-retail", "1399", "2299", 32, "Pune", "Maharashtra", "/images/shopping/products/fitbharat-yoga-dumbbell-kit.jpg", True, True, False, 4.6, 77, {"Mat": "6mm Anti-Slip TPE", "Weights": "2 x 2.5kg Hex Dumbbells"}, []),
    ("Mastering Python & System Design (Indian Edition)", "mastering-python-system-design", "IndiPress", "books", "deccan-smart-retail", "549", "799", 50, "Bengaluru", "Karnataka", "/images/shopping/products/mastering-python-system-design.jpg", False, True, False, 4.9, 203, {"Pages": "540 Pages", "Publisher": "IndiPress Technical"}, []),
]


class Command(BaseCommand):
    help = "Seeds DealBay Shopping with 14 categories, 5 Indian sellers, 36 products, real photography, and coupons."

    @transaction.atomic
    def handle(self, *args, **options):
        ensure_default_roles()
        seller_role = Role.objects.get(code="seller")

        # Deactivate legacy alias categories so Shopping shows the clean 14 photographic categories
        ProductCategory.objects.filter(slug__in=["fashion-handloom", "organic-groceries"]).update(is_active=False)

        cat_map = {}
        for name, slug, icon, img, order in CATEGORIES:
            cat, _ = ProductCategory.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "icon": icon, "image_url": img, "sort_order": order, "is_active": True},
            )
            cat_map[slug] = cat

        seller_map = {}
        for email, mobile, owner_name, store_name, slug, city, state, gst, desc, logo_img in SELLERS:
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "mobile": mobile,
                    "full_name": owner_name,
                    "is_active": True,
                    "email_verified": True,
                    "mobile_verified": True,
                    "is_verified": True,
                    "accepted_terms_at": timezone.now(),
                },
            )
            if created:
                user.set_password(DEMO_PASSWORD)
                user.save()
            UserProfile.objects.get_or_create(user=user, defaults={"city": city, "state": state})
            UserRole.objects.update_or_create(
                user=user,
                role=seller_role,
                defaults={"status": UserRole.Status.APPROVED, "approved_at": timezone.now()},
            )
            seller, _ = SellerProfile.objects.update_or_create(
                slug=slug,
                defaults={
                    "user": user,
                    "store_name": store_name,
                    "business_type": "Private Limited / MSME",
                    "owner_name": owner_name,
                    "contact_email": email,
                    "contact_mobile": mobile,
                    "business_address": f"Plot 18, Commercial Hub, {city}, {state}",
                    "gst_number": gst,
                    "description": desc,
                    "city": city,
                    "state": state,
                    "logo_url": logo_img,
                    "status": ApprovalStatus.PUBLISHED,
                    "is_verified": True,
                },
            )
            seller_map[slug] = seller

        for (
            title,
            slug,
            brand,
            cat_slug,
            seller_slug,
            price,
            mrp,
            stock,
            city,
            state,
            img_url,
            is_deal,
            is_best,
            is_handloom,
            rating,
            rev_count,
            specs,
            variants,
        ) in PRODUCTS_DATA:
            prod, _ = Product.objects.update_or_create(
                slug=slug,
                defaults={
                    "seller": seller_map[seller_slug],
                    "category": cat_map[cat_slug],
                    "title": title,
                    "brand": brand,
                    "description": f"{title} by {brand}. Sourced from verified Indian seller {seller_map[seller_slug].store_name} in {city}, {state}. Backed by quality inspection and reliable pan-India shipping.",
                    "specifications": specs,
                    "variants": variants,
                    "price": Decimal(price),
                    "mrp": Decimal(mrp),
                    "stock_quantity": stock,
                    "city": city,
                    "state": state,
                    "is_deal_of_day": is_deal,
                    "is_bestseller": is_best,
                    "is_handloom": is_handloom,
                    "rating_avg": Decimal(str(rating)),
                    "review_count": rev_count,
                    "sold_count": rev_count * 2,
                    "status": ApprovalStatus.PUBLISHED,
                    "published_at": timezone.now(),
                },
            )
            prod.images.all().delete()
            ProductImage.objects.create(product=prod, image_url=img_url, alt_text=title, is_primary=True, sort_order=0)
            ProductImage.objects.create(
                product=prod,
                image_url=cat_map[cat_slug].image_url or "/images/shopping/promotional/fallback-product.jpg",
                alt_text=f"{title} lifestyle view",
                is_primary=False,
                sort_order=1,
            )
            upsert_submission(seller_map[seller_slug].user, "shopping", "product", prod.id, prod.title, ApprovalStatus.PUBLISHED)

        for code, desc, pct, max_d, min_o in [
            ("DEALBAY10", "10% off up to ₹500 on orders above ₹999", 10, "500.00", "999.00"),
            ("FESTIVAL15", "15% off up to ₹1,000 on orders above ₹2,499", 15, "1000.00", "2499.00"),
            ("HANDLOOM15", "15% off up to ₹750 on Indian Handloom & Organics", 15, "750.00", "799.00"),
        ]:
            Coupon.objects.update_or_create(
                code=code,
                defaults={
                    "description": desc,
                    "discount_percent": pct,
                    "max_discount": Decimal(max_d),
                    "min_order_amount": Decimal(min_o),
                    "is_active": True,
                },
            )

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(CATEGORIES)} categories, {len(SELLERS)} sellers, {len(PRODUCTS_DATA)} products with real photos."))
