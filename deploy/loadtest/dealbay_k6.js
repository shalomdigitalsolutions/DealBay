// DealBay India — k6 Staged Load Test (100 -> 250 -> 500 -> 1,000 concurrent VUs)
// Usage (run from a separate load-generator host against Ubuntu staging):
//   k6 run -e BASE_URL=https://api-staging.dealbay.example.com/api/v1 deploy/loadtest/dealbay_k6.js
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:8000/api/v1";

const http2xx = new Counter("dealbay_http_2xx");
const http4xxOther = new Counter("dealbay_http_4xx_non_429");
const http429RateLimited = new Counter("dealbay_http_429_rate_limited");
const http5xx = new Counter("dealbay_http_5xx");
const connFailures = new Counter("dealbay_conn_failures");
const apiLatency = new Trend("dealbay_api_latency_ms", true);

export const options = {
  scenarios: {
    tier_100: {
      executor: "ramping-vus",
      startTime: "0s",
      stages: [
        { duration: "30s", target: 100 },
        { duration: "60s", target: 100 },
        { duration: "15s", target: 0 },
      ],
    },
    tier_250: {
      executor: "ramping-vus",
      startTime: "2m",
      stages: [
        { duration: "30s", target: 250 },
        { duration: "60s", target: 250 },
        { duration: "15s", target: 0 },
      ],
    },
    tier_500: {
      executor: "ramping-vus",
      startTime: "4m",
      stages: [
        { duration: "45s", target: 500 },
        { duration: "90s", target: 500 },
        { duration: "20s", target: 0 },
      ],
    },
    tier_1000: {
      executor: "ramping-vus",
      startTime: "7m",
      stages: [
        { duration: "60s", target: 1000 },
        { duration: "120s", target: 1000 },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    dealbay_api_latency_ms: ["p(50)<150", "p(95)<400", "p(99)<900"],
    dealbay_http_5xx: ["count==0"],
    dealbay_conn_failures: ["count<10"],
  },
};

function record(res) {
  apiLatency.add(res.timings.duration);
  if (res.status === 0) {
    connFailures.add(1);
  } else if (res.status >= 200 && res.status < 300) {
    http2xx.add(1);
  } else if (res.status === 429) {
    http429RateLimited.add(1);
  } else if (res.status >= 400 && res.status < 500) {
    http4xxOther.add(1);
  } else if (res.status >= 500) {
    http5xx.add(1);
  }
}

export default function () {
  const roll = Math.random();
  let res;
  if (roll < 0.15) {
    res = http.get(`${BASE_URL}/health/`, { tags: { endpoint: "health" } });
  } else if (roll < 0.30) {
    res = http.get(`${BASE_URL}/classifieds/categories/`, { tags: { endpoint: "categories" } });
  } else if (roll < 0.55) {
    res = http.get(`${BASE_URL}/classifieds/ads/?pagination=cursor&page_size=24`, { tags: { endpoint: "list" } });
  } else if (roll < 0.75) {
    res = http.get(`${BASE_URL}/classifieds/ads/?location=Hyderabad&pagination=cursor&page_size=24`, { tags: { endpoint: "city" } });
  } else if (roll < 0.90) {
    res = http.get(`${BASE_URL}/classifieds/ads/?search=Sofa&pagination=cursor&page_size=24`, { tags: { endpoint: "search" } });
  } else {
    res = http.get(`${BASE_URL}/search/?q=sofa&module=classifieds`, { tags: { endpoint: "global_search" } });
  }
  record(res);
  check(res, {
    "not 5xx or dropped": (r) => r.status !== 0 && r.status < 500,
  });
  sleep(0.5 + Math.random() * 1.0);
}
