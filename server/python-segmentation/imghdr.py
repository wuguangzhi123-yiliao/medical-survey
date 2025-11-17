# """Compatibility shim for the Python stdlib imghdr module removed in Python 3.13.
#
# This file contains a copy of the Python 3.12 imghdr implementation so that
# libraries which still depend on ``import imghdr`` (such as cnocr) keep working.
# """

# The code below is copied from CPython 3.12's Lib/imghdr.py

import collections
import os
import struct

__all__ = ['what']

tests = []


class _AcceptAll(bytes):
    def __contains__(self, item):
        return True


def what(file, h=None):
    """Guess the type of image contained in a file or byte stream."""
    if h is None:
        if isinstance(file, (str, bytes, os.PathLike)):
            with open(file, 'rb') as f:
                h = f.read(32)
        elif isinstance(file, collections.abc.BufferedIOBase):
            pos = file.tell()
            try:
                h = file.read(32)
            finally:
                file.seek(pos)
        else:
            raise TypeError('what() argument 1 must be str, bytes or a file object')

    for test in tests:
        res = test(h, file)
        if res is not None:
            return res
    return None


def register_test(function):
    tests.append(function)


def test_jpeg(h, f):
    if h[6:10] in (b'JFIF', b'Exif'):
        return 'jpeg'


def test_png(h, f):
    if h[0:8] == b'\211PNG\r\n\032\n':
        return 'png'


def test_gif(h, f):
    if h[:6] in (b'GIF87a', b'GIF89a'):
        return 'gif'


def test_tiff(h, f):
    if h[:2] in (b'MM', b'II') and h[2:4] in (b'\x00\x2a', b'\x2a\x00'):
        return 'tiff'


def test_rgb(h, f):
    if h[:2] == b'\001\xDA':
        return 'rgb'


def test_pbm(h, f):
    if len(h) >= 3 and h[:2] == b'P1' and h[2] in b' \n\r':
        return 'pbm'


def test_pgm(h, f):
    if len(h) >= 3 and h[:2] == b'P2' and h[2] in b' \n\r':
        return 'pgm'


def test_ppm(h, f):
    if len(h) >= 3 and h[:2] == b'P3' and h[2] in b' \n\r':
        return 'ppm'


def test_rast(h, f):
    if h[:4] == b'\x59\xA6\x6A\x95':
        return 'rast'


def test_xbm(h, f):
    if h[:2] == b'#d':
        if h.startswith(b'#define'):
            return 'xbm'


def test_bmp(h, f):
    if h[:2] == b'BM':
        return 'bmp'


def test_webp(h, f):
    if h[:4] == b'RIFF' and h[8:12] == b'WEBP':
        return 'webp'


def test_exr(h, f):
    if h[:4] == b'\x76\x2f\x31\x01':
        return 'exr'


def test_spider(h, f):
    if h[:4] == b'SP\0\0' and len(h) >= 32:
        return 'spider'


def test_ilbm(h, f):
    if len(h) < 16:
        return None
    if h[:4] == b'FORM' and h[8:12] in (b'ILBM', b'PBM ', b'ACBM', b'DEEP', b'RGBN', b'RGB8', b'ANIM'):
        return 'iff'


register_test(test_jpeg)
register_test(test_png)
register_test(test_gif)
register_test(test_tiff)
register_test(test_rgb)
register_test(test_pbm)
register_test(test_pgm)
register_test(test_ppm)
register_test(test_rast)
register_test(test_xbm)
register_test(test_bmp)
register_test(test_webp)
register_test(test_exr)
register_test(test_spider)
register_test(test_ilbm)


