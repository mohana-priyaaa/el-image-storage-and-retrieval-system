import os
from tests.config import NETWORK_SHARE_PATH


def test_network_share():

    assert os.path.exists(NETWORK_SHARE_PATH)