from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.datasets import find


def test_only_the_owner_can_open_a_dataset():
    item = SimpleNamespace(user_id=1)
    database = lambda user: SimpleNamespace(info={"user_id": user}, get=lambda *_: item)
    assert find(5, database(1)) is item
    with pytest.raises(HTTPException) as error:
        find(5, database(2))
    assert error.value.status_code == 404
