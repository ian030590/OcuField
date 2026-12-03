from random import Random

from ocufield.logic import AXES, FIELD_AXES, center_target, practice_decision, target_slots, training_defaults
from ocufield.storage import validate_config


def test_field_and_ring_slots():
    expected = dict(上='67012', 左='45670', 左上='670', 左下='456', 全部='01234567',
                    下='23456', 右='01234', 右上='012', 右下='234')
    assert FIELD_AXES == {key: tuple(map(int, axes)) for key, axes in expected.items()}
    for ring in (0, 1, 2):
        slots = target_slots(ring, AXES)
        assert [(s.ring, s.axis, s.angleDeg) for s in slots] == [(ring, a, -90 + a*45) for a in AXES]
        assert {s.axis for s in target_slots(ring, FIELD_AXES['右上'])} == {0, 1, 2}


def test_config_defaults_and_fallbacks():
    cfg = validate_config(dict(selectedMode='training', trainingSettings={
        '1': {'blocks': True, 'warmup': 0, 'color': [], 'speed': 500},
        '2': {'ring': 0, 'blocks': 9, 'intensity': 7}, '3': None}))
    assert cfg['selectedMode'] == 'training'
    settings = cfg['trainingSettings']
    assert settings['1'] == training_defaults(1)
    assert (settings['1']['centerMode'], settings['1']['warmup'], settings['1']['speed']) == ('present_absent', True, 50)
    assert settings['2'] == dict(training_defaults(2), ring=0, blocks=9)
    assert settings['3'] == dict(centerMode='identify', warmup=False, ring=2, blocks=1, speed=350,
                                 field='全部', vehicle='truck', color='白', intensity=255)
    assert validate_config(cfg) == cfg


def test_center_drawings_match_answers():
    rng = Random(4)
    for mode, answers in [('present_absent', {'present', 'absent'}), ('same_different', {'same', 'different'})]:
        seen = set()
        for _ in range(80):
            answer, vehicles = center_target(mode, rng)
            seen.add(answer)
            assert set(vehicles) <= {'car', 'truck'}
            if mode == 'present_absent':
                assert len(vehicles) == int(answer == 'present')
            else:
                assert len(vehicles) == 2 and (vehicles[0] == vehicles[1]) == (answer == 'same')
        assert seen == answers


def test_practice_repeat_decision():
    assert [practice_decision(n, True) for n in (4, 3, 2, 1)] == ['repeat'] * 3 + ['exhausted']
    assert all(practice_decision(n, False) == 'end' for n in (4, 3, 2, 1))


def test_escape_discards_only_incomplete_training_block(monkeypatch):
    from types import SimpleNamespace
    from ocufield import experiment
    config = validate_config(dict(selectedSubtest=2, selectedMode='training'))
    config['trainingSettings']['2'].update(blocks=2, warmup=True)
    flips = (frame / 60 for frame in range(61))
    display = SimpleNamespace(size=(640, 480), flip=lambda: next(flips), close=lambda: None, prepare_answers=lambda *_: None,
                              initial_refresh=lambda *_: None, message=lambda *_, **kwargs: 0)
    monkeypatch.setattr(experiment, 'Display', lambda *_: display)
    monkeypatch.setattr(experiment, 'verify_pixels', lambda _: None)
    monkeypatch.setattr(experiment, 'monitor_refresh_hz', lambda _: 60)

    def trial(display, config, run, geometry, practice, number, *args):
        if number == 23:
            raise experiment.Aborted
        if not practice:
            assert run.durationFrames == 21
        return dict(practice=practice, trialNumber=number, correct=True, durationMs=350), None

    monkeypatch.setattr(experiment, 'trial', trial)
    visual = SimpleNamespace(Window=lambda **_: SimpleNamespace(_hw_handle=1, close=lambda: None))
    result = experiment.run_experiment(visual, config, fullscreen=False, scripted=True)
    assert result['aborted'] and not result['timingStopped']
    assert [(b['block'], b['correct'], b['total'], b['thresholdMs']) for b in result['blocks']] == [(1, 16, 16, None)]
    assert [t['block'] for t in result['trials']] == [None]*4 + [1]*16


def test_training_subtest_validation_and_migration():
    assert validate_config({'selectedSubtest': 3})['trainingSubtest'] == 1
    legacy = dict(selectedMode='training', selectedSubtest=3)
    assert validate_config(legacy)['trainingSubtest'] == 3
    for value in (1, 2, 3):
        assert validate_config(dict(legacy, trainingSubtest=value))['trainingSubtest'] == value
    for value in (True, False, 2.0, '2', 0, 4, None):
        assert validate_config(dict(legacy, trainingSubtest=value))['trainingSubtest'] == 1


def test_rules_select_independent_run_config():
    from unittest.mock import Mock
    from ocufield.ui import App, calculate_screen_geometry

    app = Mock()
    app.config = validate_config(dict(selectedMode='practice', selectedSubtest=2, trainingSubtest=3))
    app.subject_var.get.return_value = ' P01 '
    app.preview_geometry.return_value = calculate_screen_geometry(53, 30, 50, 15, 2.5, (1280, 800))
    for training, mode, subtest in [(True, 'training', 3), (False, 'practice', 2)]:
        App.rules(app, training=training)
        assert app.run_config == dict(app.config, subjectId='P01', selectedMode=mode, selectedSubtest=subtest)
        assert app.config['selectedMode'] == 'practice' and app.config['selectedSubtest'] == 2


def test_settings_dropdowns(monkeypatch):
    import tkinter as tk
    from tkinter import ttk
    import pytest
    from ocufield import ui

    try:
        root = tk.Tk()
    except tk.TclError as error:
        pytest.skip(f'Tk display unavailable: {error}')
    try:
        root.withdraw()
        monkeypatch.setattr(ui, 'load_config', lambda: validate_config(dict(selectedMode='training', selectedSubtest=2)))
        monkeypatch.setattr(ui, 'monitor_rect', lambda _: (0, 0, 1280, 800))
        app = ui.App(root, None)

        def descendants(parent):
            for child in parent.winfo_children():
                yield child
                yield from descendants(child)

        widgets = list(descendants(app.body))
        assert not any(isinstance(w, ttk.Combobox) for w in widgets)
        assessment, training, *_ = [w for w in widgets if isinstance(w, ui.Dropdown)]
        assert assessment.label['text'] == ui.SUBTEST_TITLES[1] + ' · 正式測驗 (Test)'
        assert training.label['text'] == ui.SUBTEST_TITLES[1]
        training.menu.invoke(2)
        settings = app.read_settings()
        assert (settings['selectedMode'], settings['selectedSubtest'], settings['trainingSubtest']) == ('formal', 2, 3)
        root.after_cancel(app.pending_save)
    finally:
        root.destroy()
