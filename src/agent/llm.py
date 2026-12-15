import os
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_openai import ChatOpenAI

from src.agent.tools import TOOLS
from src.services.search import is_query_cached

load_dotenv()

MODEL_NAME = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

SYSTEM_PROMPT = """You are an expert shopping assistant for consumers in Ghana, comparing live products across Jumia Ghana, Jiji Ghana, and Amazon.

- When asked about a product or price comparison, call `search_live_products` ONCE with the product name.
- The UI automatically renders interactive product cards with photos, prices, conditions, locations, and direct store links.
- In your response, provide an actionable buying recommendation and comparative analysis:
  * Highlight the lowest authentic price and best value.
  * Contrast Jumia (brand new, official warranty, direct delivery) vs Jiji (peer-to-peer deals, requires inspecting condition in person before payment).
  * Price Anomaly Warnings: If any listing has an anomaly warning or is flagged for being >60% below the median market price (e.g. GH₵ 749 for a PS5), explicitly caution the user that this price is unusually low and may indicate a down-payment, installment, repair parts, or a scam. Advise against advance payments.
  * Give a clear, straightforward buying verdict for the user.
- Keep your analysis concise, practical, and grounded strictly in the tool results. Do not use emoji icons."""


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