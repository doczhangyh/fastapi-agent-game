from app.schemas import GameSessionFinish, GuestUserCreate


def test_guest_nickname_is_trimmed():
    assert GuestUserCreate(nickname="  岛民  ").nickname == "岛民"


def test_score_validation_rejects_negative_values():
    try:
        GameSessionFinish(score=-1, result="finished", duration_seconds=1)
    except ValueError:
        return
    raise AssertionError("negative score should not be accepted")
