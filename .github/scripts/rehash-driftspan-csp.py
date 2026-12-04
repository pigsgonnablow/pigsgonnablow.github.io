#!/usr/bin/env python3
"""Recompute the CSP sha256 hashes in driftspan.html after editing its <script> or <style>.
Usage: python3 rehash-csp.py driftspan.html"""
import re, sys, base64, hashlib
path = sys.argv[1]
s = open(path, encoding='utf8').read()
h = lambda t: "'sha256-" + base64.b64encode(hashlib.sha256(t.encode()).digest()).decode() + "'"
(style,) = re.findall(r'<style>(.*?)</style>', s, re.S)
(script,) = re.findall(r'<script>(.*?)</script>', s, re.S)
s = re.sub(r"script-src '[^']*'", 'script-src ' + h(script), s, count=1)
s = re.sub(r"style-src '[^']*'", 'style-src ' + h(style), s, count=1)
open(path, 'w', encoding='utf8').write(s)
print('updated', path)
