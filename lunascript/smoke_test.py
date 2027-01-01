from contextlib import redirect_stderr
from datetime import datetime
from io import StringIO
from pathlib import Path
import os
import tempfile
import unittest
from unittest.mock import patch
import lunascript as app

class SmokeTests(unittest.TestCase):
    def cli_error(self, args, env, message):
        stderr = StringIO()
        with patch.dict(os.environ, env, clear=True), redirect_stderr(stderr):
            with patch.object(app, 'open_request', side_effect=AssertionError('Network not allowed')):
                with self.assertRaises(SystemExit) as error:
                    app.main(args)
        self.assertEqual(error.exception.code, 2)
        self.assertIn(message, stderr.getvalue())

    def test_missing_key(self):
        self.cli_error(['idea'], {}, 'Set the OPENROUTER_API_KEY')

    def test_paid_flag(self):
        self.cli_error(['--model', 'example/paid', 'idea'], {}, 'ending in :free')

    def test_paid_environment(self):
        self.cli_error(['idea'], {'LUNASCRIPT_MODEL': 'example/paid'}, 'ending in :free')

    def test_malformed_payload(self):
        for payload, message in [(b'{', 'invalid JSON'), (b'{"choices":[]}', 'missing draft content')]:
            with self.subTest(payload=payload):
                with patch.object(app, 'open_request') as mock, redirect_stderr(StringIO()) as stderr:
                    mock.return_value.__enter__.return_value.read.return_value = payload
                    with patch.dict(os.environ, {'OPENROUTER_API_KEY': 'offline-test'}, clear=True):
                        self.assertEqual(app.main(['idea']), 1)
                    self.assertIn(message, stderr.getvalue())

    def test_same_second(self):
        with tempfile.TemporaryDirectory() as name:
            now = datetime(2026, 1, 1, 12, 0, 0)
            first = app.save_draft('one', Path(name), now)
            second = app.save_draft('two', Path(name), now)
            self.assertNotEqual(first, second)
            self.assertEqual(first.read_text(encoding='utf-8'), 'one\n')
            self.assertEqual(second.read_text(encoding='utf-8'), 'two\n')

if __name__ == '__main__':
    unittest.main(verbosity=2)
