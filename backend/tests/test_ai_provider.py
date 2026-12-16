"""Memeriksa bentuk permintaan Gemini dan penanganan kegagalan memakai transport palsu (tanpa jaringan)."""

import json

import httpx
import pytest

from app.assistant import AssistantError, GeminiProvider
from app.config import Settings

ANSWER = {"topic": "kesehatan", "reply": "ok", "service": "laboratory", "max_distance_km": None,
          "next_action": "search", "possible_emergency": False}


def provider(handler):
    settings = Settings(ai_api_key="test-placeholder")
    return GeminiProvider(settings, transport=httpx.MockTransport(handler))


def gemini(text=json.dumps(ANSWER), status=200):
    body = {"candidates": [{"content": {"parts": [{"text": text}]}, "finishReason": "STOP"}]}
    return httpx.Response(status, json=body)


def test_request_shape_and_parsing():
    seen = {}

    def handler(request):
        seen["body"] = json.loads(request.content)
        seen["key"] = request.headers.get("x-goog-api-key")
        seen["url"] = str(request.url)
        return gemini()

    answer = provider(handler).answer([{"role": "user", "content": "tes darah"}], False)
    assert answer.service == "laboratory" and answer.topic == "kesehatan"
    assert seen["key"] == "test-placeholder" and "test-placeholder" not in seen["url"]  # kunci di header, bukan URL
    config = seen["body"]["generationConfig"]
    assert config["responseMimeType"] == "application/json" and "topic" in config["responseSchema"]["properties"]
    assert "kesehatan" in seen["body"]["systemInstruction"]["parts"][0]["text"]
    assert "Lokasi pengguna belum dibagikan" in seen["body"]["systemInstruction"]["parts"][0]["text"]
    assert seen["body"]["contents"] == [{"role": "user", "parts": [{"text": "tes darah"}]}]


def test_assistant_role_is_sent_as_model():
    seen = {}

    def handler(request):
        seen["contents"] = json.loads(request.content)["contents"]
        return gemini()

    provider(handler).answer([{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"},
                              {"role": "user", "content": "c"}], True)
    assert [c["role"] for c in seen["contents"]] == ["user", "model", "user"]


@pytest.mark.parametrize("response", [
    lambda r: httpx.Response(500, json={"error": {"message": "x"}}),
    lambda r: httpx.Response(200, json={"promptFeedback": {"blockReason": "SAFETY"}}),
    lambda r: gemini("bukan json"),
])
def test_failures_raise_assistant_error(response):
    with pytest.raises(AssistantError):
        provider(response).answer([{"role": "user", "content": "hi"}], False)
