"""Reads a BVH recording and turns it into our axes: metres, front is -Y, the person's left is +X, up is +Z."""
import numpy as np

AXES = np.array([[1., 0, 0], [0, 0, -1], [0, 1, 0]])          # BVH: Y up, front +Z


def turns(axis, deg):
    """One rotation matrix per frame."""
    a, i = np.radians(deg), 'XYZ'.index(axis)
    j, k = (i + 1) % 3, (i + 2) % 3
    R = np.zeros((len(a), 3, 3))
    R[:, i, i] = 1
    R[:, j, j] = R[:, k, k] = np.cos(a)
    R[:, j, k], R[:, k, j] = -np.sin(a), np.sin(a)
    return R


class Recording:
    """R[name]: rotation of a joint against its resting pose, seen from the room. X[name]: its place. fps: frames per second."""

    def __init__(self, path):
        head, _, motion = open(path, encoding='ascii').read().partition('MOTION')
        lines = motion.split('\n')
        n = next(k for k, s in enumerate(lines) if s.startswith('Frame Time'))
        self.fps = 1 / float(lines[n].split(':')[1])
        data = np.array([s.split() for s in lines[n + 1:] if s.strip()], float)
        self.R, self.X, stack, at, name, order = {}, {}, [], 0, None, []
        for w in (s.split() for s in head.split('\n') if s.strip()):
            if w[0] in ('ROOT', 'JOINT', 'End'):
                name = w[1] if w[0] != 'End' else stack[-1] + 'End'
                order.append(name)
            elif w[0] == '{':
                stack.append(name)
            elif w[0] == '}':
                stack.pop()
            elif w[0] == 'OFFSET':
                off, up = np.array(w[1:4], float), stack[-2] if len(stack) > 1 else None
                self.X[name] = np.tile(off, (len(data), 1)) if up is None else self.X[up] + self.R[up] @ off
                self.R[name] = np.tile(np.eye(3), (len(data), 1, 1)) if up is None else self.R[up]
            elif w[0] == 'CHANNELS':
                own = np.tile(np.eye(3), (len(data), 1, 1))
                for c in w[2:]:
                    v, at = data[:, at], at + 1
                    if c.endswith('position'):
                        self.X[name][:, 'XYZ'.index(c[0])] = v
                    else:
                        own = own @ turns(c[0], v)
                self.R[name] = self.R[name] @ own
        for k in order:
            self.X[k] = self.X[k] @ AXES.T / 100
            self.R[k] = AXES @ self.R[k] @ AXES.T
        self.frames = len(data)
