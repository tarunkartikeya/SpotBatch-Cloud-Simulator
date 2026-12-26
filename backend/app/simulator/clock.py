class VirtualClock:
    def __init__(self, start_time: float = 0.0, speed_multiplier: float = 1.0):
        self._time: float = start_time
        self._speed: float = speed_multiplier

    @property
    def current_time(self) -> float:
        return self._time

    @property
    def speed(self) -> float:
        return self._speed

    def set_speed(self, speed: float):
        self._speed = max(0.1, min(speed, 50.0))

    def advance(self, delta: float) -> float:
        self._time += max(0.0, delta)
        return self._time

    def reset(self, start_time: float = 0.0):
        self._time = start_time
