import runpy
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

app = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts/lot3-test.py"))
url = "https://abcdefghijklmnopqrst.supabase.co"
key = "sb_publishable_" + "x" * 24
block = f'NEXT_PUBLIC_SUPABASE_URL="{url}/"\r\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY={key}\r\n'


class Launcher(unittest.TestCase):
    def test_paste(self):
        self.assertEqual(app["parse_config"](block), (url, key))
        self.assertEqual(app["parse_config"]("\n".join(reversed(block.splitlines()))), (url, key))
        self.assertEqual(app["prepare"](*block.splitlines()), app["prepare"](url, key))

    def test_refusals(self):
        for bad in [block.replace(url, app["PROD"]), block.replace(key, "sb_secret_fake"),
                    block + block, block.splitlines()[0], block.replace(url, url + ".invalid")]:
            with self.assertRaises(ValueError):
                app["prepare"](*app["parse_config"](bad))

    def test_mac_retry(self):
        server = MagicMock()
        with patch("sys.argv", ["lot3-test.py", "--presse-papiers"]), patch("builtins.input"), \
                patch("builtins.print"), patch("subprocess.check_output", side_effect=["", block]), \
                patch.dict(app["main"].__globals__, ThreadingHTTPServer=server):
            app["main"]()
        instance = server.return_value.__enter__.return_value
        instance.serve_forever.assert_called_once()
        self.assertIn(url.encode(), instance.assets["cloud.js"])
        self.assertNotIn(app["PROD"].encode(), instance.assets["cloud.js"])
