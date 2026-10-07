"""OpenAI Responses API calling the CPFHub remote MCP server directly.

pip install openai
export OPENAI_API_KEY=...  CPFHUB_API_KEY=...
python examples/openai_example.py
"""

import os

from openai import OpenAI

client = OpenAI()

response = client.responses.create(
    model="gpt-4.1",
    tools=[
        {
            "type": "mcp",
            "server_label": "cpfhub",
            "server_url": "https://api.cpfhub.io/mcp",
            "headers": {"x-api-key": os.environ["CPFHUB_API_KEY"]},
            # lookup_cpf (1 credit if found) and get_quota_info (free). Add "lookup_cpf_realtime" (1.5 credits) if needed.
            "allowed_tools": ["lookup_cpf", "get_quota_info"],
            "require_approval": "never",
        }
    ],
    input="What is the name and birth date of the person with CPF 123.456.789-09? Then tell me how many credits I have left.",
)

print(response.output_text)
