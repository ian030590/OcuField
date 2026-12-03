from pathlib import Path
import sys
from types import SimpleNamespace

import pytest

from ocufield import storage, stimuli
from ocufield.experiment import framebuffer_point


@pytest.mark.parametrize('platform,folder', [
    ('win32', 'roaming'), ('darwin', 'Library/Application Support'), ('linux', 'xdg'),
])
def test_config_location(monkeypatch, tmp_path, platform, folder):
    monkeypatch.setattr(Path, 'home', lambda: tmp_path)
    monkeypatch.setattr(sys, 'platform', platform)
    monkeypatch.setenv('APPDATA', str(tmp_path / 'roaming'))
    monkeypatch.setenv('XDG_CONFIG_HOME', str(tmp_path / 'xdg'))
    assert storage.config_path() == tmp_path / folder / 'OcuField/config.json'
    if platform == 'linux':
        monkeypatch.delenv('XDG_CONFIG_HOME')
        assert storage.config_path() == tmp_path / '.config/OcuField/config.json'


def test_download_locations(monkeypatch, tmp_path):
    monkeypatch.setattr(Path, 'home', lambda: tmp_path)
    monkeypatch.setattr(sys, 'platform', 'darwin')
    assert storage.downloads_path() == tmp_path / 'Downloads'
    monkeypatch.setattr(sys, 'platform', 'linux')
    chosen = tmp_path / '下載'
    monkeypatch.setattr(storage.subprocess, 'run', lambda *a, **kw: SimpleNamespace(stdout=f'{chosen}\n'))
    assert storage.downloads_path() == chosen
    monkeypatch.setattr(storage.subprocess, 'run', lambda *a, **kw: SimpleNamespace(stdout=''))
    assert storage.downloads_path() == tmp_path / 'Downloads'


@pytest.mark.parametrize('platform,name', [('darwin', 'Hiragino Sans GB.ttc'), ('win32', 'msjhbd.ttc'),
                                            ('linux', 'NotoSansCJK-Bold.ttc')])
def test_font_selection(monkeypatch, platform, name):
    monkeypatch.setenv('WINDIR', 'Windows')
    monkeypatch.setattr(sys, 'platform', platform)
    monkeypatch.setattr(Path, 'is_file', lambda path: path.name == name)
    monkeypatch.setattr(stimuli.subprocess, 'check_output', lambda *a, **kw: '/fonts/' + name)
    assert stimuli.font_path.__wrapped__().name == name
    monkeypatch.setattr(Path, 'is_file', lambda _: False)
    with pytest.raises(RuntimeError, match='中文字型'):
        stimuli.font_path.__wrapped__()


def test_framebuffer_point():
    assert framebuffer_point(25, 10, (100, 80), (200, 160)) == (50, 140)
    assert framebuffer_point(25, 10, (100, 80), (100, 80)) == (25, 70)


def test_linux_runtime_restores_home_and_keeps_x11_authority(monkeypatch, tmp_path):
    import os
    from ocufield.experiment import runtime

    monkeypatch.setattr(sys, 'platform', 'linux')
    monkeypatch.setenv('HOME', str(tmp_path))
    monkeypatch.setenv('USERPROFILE', str(tmp_path))
    monkeypatch.delenv('XAUTHORITY', raising=False)
    monkeypatch.delenv('MPLCONFIGDIR', raising=False)

    class PsychoPy:
        prefs = SimpleNamespace(connections={}, hardware={})

        @property
        def visual(self):
            assert Path(os.environ['HOME']).parent == tmp_path
            assert Path(os.environ['XAUTHORITY']) == tmp_path / '.Xauthority'
            return self

    psychopy = PsychoPy()
    monkeypatch.setitem(sys.modules, 'psychopy', psychopy)
    with runtime(tmp_path) as visual:
        assert visual is psychopy
        assert Path(os.environ['HOME']) == tmp_path
        assert 'XAUTHORITY' not in os.environ
    assert 'MPLCONFIGDIR' not in os.environ
