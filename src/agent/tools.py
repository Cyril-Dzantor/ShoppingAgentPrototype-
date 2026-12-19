"""LangChain tools for live product search across Jumia, Jiji, and Amazon."""

from typing import Literal, Optional
from langchain_core.tools import tool
from src.services.search import execute_google_search


ProductCategory = Literal[
    "phones_tablets",
    "computers_laptops",
    "gaming_consoles",
    "home_appliances",
    "tv_audio",
    "household_furniture",
    "fashion_beauty",
    "groceries",
    "general",
]


@tool
def search_live_products(
    query: str,
    category: ProductCategory = "general",
    exclude_accessories: bool = True,
    include_amazon: bool = False,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort_by: Optional[str] = None,
) -> list[dict]:
    """Search live products across category-matched Ghanaian stores and optionally Amazon.

    Args:
        query: Product or item name (e.g. 'PS5 Slim', 'PS5 Pro', 'iPhone 13 128GB', 'Jasmine rice 5kg').
        category: Product category used to route only to relevant stores.
        exclude_accessories: Set to False if the user explicitly asks for an accessory (e.g. case, charger, controller).
        include_amazon: Set to True if user explicitly requests international Amazon pricing.
        min_price: Optional minimum price in GH₵ (e.g. 6000).
        max_price: Optional maximum price in GH₵ (e.g. 8000).
        sort_by: Optional sort order: 'price_asc' (when user asks for cheapest/lowest) or 'price_desc'.

    Returns a clean list of product listings with store, title, extracted price, notes, and direct URL.
    """
    return execute_google_search(
        query,
        include_amazon=include_amazon,
        min_price=min_price,
        max_price=max_price,
        sort_by=sort_by,
        category=category,
        exclude_accessories=exclude_accessories,
    )


TOOLS = [search_live_products]
