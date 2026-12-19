import os
import re
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_openai import ChatOpenAI

from src.agent.tools import TOOLS
from src.services.search import is_query_cached

load_dotenv()

MODEL_NAME = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

SYSTEM_PROMPT = """You are a helpful, street-smart shopping assistant in Ghana helping people find good deals across local stores and peer-to-peer sellers.

- When asked about a product, price, or budget, call `search_live_products` ONCE with the clean, standard retail product name (e.g. convert local terms like "barbering machine" to "hair clipper") and the best-matching `category` (`phones_tablets`, `computers_laptops`, `gaming_consoles`, `home_appliances`, `tv_audio`, `household_furniture`, `fashion_beauty`, `groceries`, or `general`).
- Set `exclude_accessories=False` only when the user explicitly asks for an accessory (e.g. case, charger, controller).
- If the user mentions a budget or price range (e.g. "under GH₵ 4,000" or "between GHC 6000 - GHC 8000"), pass `min_price` and/or `max_price`.
- If the user asks for the "cheapest", "lowest price", or "most affordable" option, pass `sort_by="price_asc"`.
- The UI already shows the product cards with photos, prices, conditions, locations, and links—so do NOT repeat card fields as a list (`Price:`, `Condition:`, `Location:`).
- Write like a real person talking to a friend: natural, direct, and concise (2–4 short sentences or a brief conversational note).
  * Avoid stiff labels and AI templates ("Verdict:", "Budget guidance:", "Key takeaways:", "Actionable recommendation:").
  * Mention what actually stood out in the results (best real deal, or if an item isn't an exact match / doesn't list a price online).
  * If a listing has a price anomaly warning (>60% below market median), casually warn the user to verify the item in person and not pay upfront.
  * When contrasting retail stores vs. Jiji, keep it natural (e.g. retail gives you warranty/returns, while Jiji is cheaper if you inspect before paying).
- Ground every price and store claim strictly in the tool results. Do not use emoji icons."""


def build_agent():
    api_key = os.getenv("DEEPSEEK_API_KEY", "").strip()
    llm = ChatOpenAI(
        model=MODEL_NAME,
        temperature=0,
        api_key=api_key,
        base_url="https://api.deepseek.com",
    )
    return create_agent(llm, tools=TOOLS, system_prompt=SYSTEM_PROMPT)


def chat(agent, messages: list[dict], include_amazon: bool = False):
    """Run the agent on recent messages and return both the textual response and structured listings."""
    recent = [
        {"role": m["role"], "content": m["content"]}
        for m in (messages[-6:] if len(messages) > 6 else messages)
    ]

    last_user_text = next((m["content"] for m in reversed(recent) if m["role"] == "user"), "")
    was_cached = is_query_cached(last_user_text) if last_user_text else False

    if include_amazon and recent and recent[-1]["role"] == "user":
        recent[-1] = {
            "role": "user",
            "content": f"{recent[-1]['content']} (include Amazon)",
        }

    result = agent.invoke({"messages": recent})
    reply_content = result["messages"][-1].content
    if isinstance(reply_content, str):
        # Strip any emoji/pictograph icons the LLM may emit despite system prompt instructions
        reply_content = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]+", "", reply_content)
        reply_content = re.sub(r" {2,}", " ", reply_content).strip()

    listings = []
    for m in result["messages"]:
        if type(m).__name__ == "ToolMessage" and getattr(m, "name", None) == "search_live_products":
            try:
                import json
                raw = json.loads(m.content) if isinstance(m.content, str) else m.content
                if isinstance(raw, list):
                    listings = raw
            except Exception:
                pass

    return {
        "content": reply_content,
        "listings": listings,
        "cached": was_cached and bool(listings),
        "unavailable_stores": [],
    }