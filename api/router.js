import adjustPoints from "../server/admin/adjust-points.js";
import audit from "../server/admin/audit.js";
import branding from "../server/admin/branding.js";
import paymentSettings from "../server/admin/payment-settings.js";
import adminPlans from "../server/admin/plans.js";
import adminSettings from "../server/admin/settings.js";
import subscriptionRequests from "../server/admin/subscription-requests.js";
import adminTools from "../server/admin/tools.js";
import userManage from "../server/admin/user-manage.js";
import users from "../server/admin/users.js";
import verify from "../server/admin/verify.js";

import chat from "../server/ai/chat.js";

import codes from "../server/codes/index.js";
import manageCodes from "../server/codes/manage.js";
import redeemCode from "../server/codes/redeem.js";

import paymentMethods from "../server/payment-methods.js";
import plansList from "../server/plans/list.js";

import balance from "../server/points/balance.js";
import history from "../server/points/history.js";
import orders from "../server/points/orders.js";
import packages from "../server/points/packages.js";
import requestPoints from "../server/points/request.js";
import reviewPoints from "../server/points/review.js";

import profile from "../server/profile.js";
import status from "../server/status.js";

import mySubscriptionRequests from "../server/subscriptions/my-requests.js";
import requestSubscription from "../server/subscriptions/request.js";
import reviewSubscription from "../server/subscriptions/review.js";
import subscriptionStatus from "../server/subscriptions/status.js";

import toolsList from "../server/tools/list.js";

const routes = {
  "admin/adjust-points": adjustPoints,
  "admin/audit": audit,
  "admin/branding": branding,
  "admin/payment-settings": paymentSettings,
  "admin/plans": adminPlans,
  "admin/settings": adminSettings,
  "admin/subscription-requests": subscriptionRequests,
  "admin/tools": adminTools,
  "admin/user-manage": userManage,
  "admin/users": users,
  "admin/verify": verify,

  "ai/chat": chat,

  "codes": codes,
  "codes/manage": manageCodes,
  "codes/redeem": redeemCode,

  "payment-methods": paymentMethods,
  "plans/list": plansList,

  "points/balance": balance,
  "points/history": history,
  "points/orders": orders,
  "points/packages": packages,
  "points/request": requestPoints,
  "points/review": reviewPoints,

  "profile": profile,
  "status": status,

  "subscriptions/my-requests": mySubscriptionRequests,
  "subscriptions/request": requestSubscription,
  "subscriptions/review": reviewSubscription,
  "subscriptions/status": subscriptionStatus,

  "tools/list": toolsList
};

export default async function handler(req, res) {
  const routeValue = req.query.__route;

  const route = Array.isArray(routeValue)
    ? routeValue.join("/")
    : typeof routeValue === "string"
      ? routeValue
      : "";

  const path = route.replace(/^\/+|\/+$/g, "");

  const selectedHandler = routes[path];

  if (!selectedHandler) {
    return res.status(404).json({
      success: false,
      error: "API route not found"
    });
  }

  try {
    return await selectedHandler(req, res);
  } catch (error) {
    console.error("API router error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: "Internal server error"
      });
    }
  }
}
