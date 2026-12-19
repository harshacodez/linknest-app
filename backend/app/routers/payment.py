"""One-off PayPal orders that unlock LinkNest Pro for a month or a year."""

import logging

import requests
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import PAYPAL_API, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET
from app.database import get_db
from app.helpers.subscriptionCounter import subscriptionEndDate
from app.models import Payment, Subscription, User

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/payments",
    tags=["payments"],
    responses={
        400: {"description": "Invalid input"},
        401: {"description": "Unauthorized"},
        502: {"description": "PayPal error"},
    },
)

# Prices live on the server; the client only ever sends a plan id.
SUBSCRIPTION_PLANS = {
    "pro_monthly": {
        "description": "Pro Monthly Subscription",
        "price": "4.99",
        "repeat": "monthly",
    },
    "pro_yearly": {"description": "Pro Yearly Subscription", "price": "49.99", "repeat": "yearly"},
}
CURRENCY = "USD"


class CreateOrder(BaseModel):
    plan_id: str


def paypal_headers() -> dict:
    response = requests.post(
        f"{PAYPAL_API}/v1/oauth2/token",
        auth=(PAYPAL_CLIENT_ID or "", PAYPAL_CLIENT_SECRET or ""),
        data={"grant_type": "client_credentials"},
        timeout=15,
    )
    if response.status_code != 200:
        logger.error("PayPal token request failed: %s", response.status_code)
        raise HTTPException(status_code=502, detail="Payment provider unavailable")
    return {
        "Authorization": f"Bearer {response.json()['access_token']}",
        "Content-Type": "application/json",
    }


@router.post("/create-order")
def create_order(body: CreateOrder, current_user: User = Depends(get_current_user)):
    plan = SUBSCRIPTION_PLANS.get(body.plan_id)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid subscription plan")

    response = requests.post(
        f"{PAYPAL_API}/v2/checkout/orders",
        headers=paypal_headers(),
        json={
            "intent": "CAPTURE",
            "purchase_units": [
                {
                    # Ties the order to this user and plan, checked again on capture.
                    "custom_id": f"{current_user.id}:{body.plan_id}",
                    "description": plan["description"],
                    "amount": {"currency_code": CURRENCY, "value": plan["price"]},
                }
            ],
            "application_context": {
                "brand_name": "LinkNest",
                "user_action": "PAY_NOW",
                "shipping_preference": "NO_SHIPPING",
            },
        },
        timeout=15,
    )
    if response.status_code not in (200, 201):
        logger.error("PayPal order creation failed: %s", response.status_code)
        raise HTTPException(status_code=502, detail="Failed to create PayPal order")

    data = response.json()
    approval_url = next((link["href"] for link in data["links"] if link["rel"] == "approve"), None)
    return {"id": data["id"], "approval_url": approval_url}


@router.post("/capture-order/{order_id}")
def capture_order(
    order_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not order_id.isalnum():
        raise HTTPException(status_code=400, detail="Invalid order id")

    response = requests.post(
        f"{PAYPAL_API}/v2/checkout/orders/{order_id}/capture",
        headers=paypal_headers(),
        timeout=30,
    )
    if response.status_code not in (200, 201):
        logger.error("PayPal capture failed: %s", response.status_code)
        raise HTTPException(status_code=502, detail="Failed to capture order")

    data = response.json()
    capture = data["purchase_units"][0]["payments"]["captures"][0]
    amount = capture["amount"]
    owner_id, _, plan_id = capture.get("custom_id", "").partition(":")
    plan = SUBSCRIPTION_PLANS.get(plan_id)

    if (
        data["status"] != "COMPLETED"
        or owner_id != str(current_user.id)
        or not plan
        or amount["currency_code"] != CURRENCY
        or amount["value"] != plan["price"]
    ):
        logger.error("Captured order %s does not match a plan for this user", order_id)
        raise HTTPException(status_code=400, detail="Order does not match a subscription plan")

    payment = Payment(
        user_id=str(current_user.id),
        amount=float(amount["value"]),
        status=data["status"],
        paypal_order_id=data["id"],
    )
    db.add(payment)
    db.flush()
    db.refresh(payment)

    db.add(
        Subscription(
            user_id=str(current_user.id),
            plan=plan_id,
            start_date=payment.payment_date,
            end_date=subscriptionEndDate(payment.payment_date, plan["repeat"]),
            paypal_order_id=data["id"],
        )
    )
    current_user.plan = plan_id
    db.commit()

    return {
        "status": data["status"],
        "order_id": data["id"],
        "amount": amount["value"],
        "currency": amount["currency_code"],
    }
