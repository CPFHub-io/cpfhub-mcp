"""LangChain / LangGraph agent using the CPFHub remote MCP server.

pip install langchain-mcp-adapters langgraph "langchain[openai]"
export OPENAI_API_KEY=...  CPFHUB_API_KEY=...
python examples/langchain_example.py
"""

import asyncio
import os

from langchain_mcp_adapters.client import MultiServerMCPClient
from langgraph.prebuilt import create_react_agent


async def main():
    client = MultiServerMCPClient(
        {
            "cpfhub": {
                "transport": "streamable_http",
                "url": "https://api.cpfhub.io/mcp",
                "headers": {"x-api-key": os.environ["CPFHUB_API_KEY"]},
            }
        }
    )
    tools = await client.get_tools()  # every tool available to your account; filter them if you need only some
    agent = create_react_agent("openai:gpt-4.1", tools)

    result = await agent.ainvoke(
        {"messages": [{"role": "user", "content": "Is CPF 123.456.789-09, born 15/06/1990, regular at Receita Federal?"}]}
    )
    print(result["messages"][-1].content)


if __name__ == "__main__":
    asyncio.run(main())
