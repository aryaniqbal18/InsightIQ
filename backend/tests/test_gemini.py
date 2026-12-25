import httpx
import pytest

from app.services import gemini


def test_returns_text_and_keeps_key_out_of_url():
    def reply(request):
        assert "secret" not in str(request.url)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Revenue was 10."}]}}]})

    assert gemini.ask("Why?", {}, "secret", "m", httpx.MockTransport(reply)) == "Revenue was 10."


def test_rate_limit_has_a_clear_error():
    with pytest.raises(gemini.AIError) as error:
        gemini.ask("Why?", {}, "k", "m", httpx.MockTransport(lambda r: httpx.Response(429)))
    assert error.value.status == 429
