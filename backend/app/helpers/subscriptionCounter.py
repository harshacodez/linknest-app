from datetime import datetime
from typing import Literal

from dateutil.relativedelta import relativedelta


def subscriptionEndDate(start_date: datetime, plan: Literal["monthly", "yearly"]) -> datetime:
    """
    Calculates the subscription end date based on the start date and plan type.

    Parameters:
    - start_date (datetime): The date the subscription starts.
    - plan (str): The type of subscription plan. Accepts 'monthly' or 'yearly'.

    Returns:
    - datetime: The calculated end date of the subscription.

    Raises:
    - ValueError: If the plan is not supported.
    """

    if plan == "monthly":
        end_date = start_date + relativedelta(months=1)
    elif plan == "yearly":
        end_date = start_date + relativedelta(years=1)
    else:
        raise ValueError("Invalid plan type. Choose 'monthly' or 'yearly'.")

    return end_date
