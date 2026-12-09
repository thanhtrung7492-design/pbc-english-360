"""Prepare English input for the offline British school voices before phonemization."""
import json
import re
import sys
import unicodedata

SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()
AMOUNT = re.compile(r'(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:Vietnamese\s+dong|dong\b|đồng\b|VN[DĐ]\b|₫|đ\b)', re.I)
MEASURE = re.compile(r'(?<![\d.,])(\d+(?:\.\d+)?)\s*(°C|°F|°|%|kg\b|ml\b)', re.I)

def cardinal(n):
    if n < 20:
        return SMALL[n]
    if n < 100:
        rest = n % 10
        return TENS[n // 10] + ('-' + SMALL[rest] if rest else '')
    for scale, label in ((10**9, 'billion'), (10**6, 'million'), (1000, 'thousand'), (100, 'hundred')):
        if n >= scale:
            rest = n % scale
            tail = (' and ' if rest < 100 else ' ') + cardinal(rest) if rest else ''
            return cardinal(n // scale) + ' ' + label + tail

def measure(match):
    amount, unit = match.groups()
    whole, point, fraction = amount.partition('.')
    words = cardinal(int(whole)) + (' point ' + ' '.join(SMALL[int(x)] for x in fraction) if point else '')
    plural = '' if float(amount) == 1 else 's'
    units = {'%':'per cent','°':'degree'+plural,'°c':'degree'+plural+' Celsius','°f':'degree'+plural+' Fahrenheit',
             'kg':'kilogram'+plural,'ml':'millilitre'+plural}
    return words + ' ' + units[unit.lower()]

def for_speech(text):
    text = unicodedata.normalize('NFC',text).strip()
    if not text or re.search(r'_{2,}|<[^>]+>|(?:\.{3}|…)$',text):
        raise ValueError('Incomplete spoken sentence: '+text)
    if re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+",text):
        return cardinal(int(re.sub("[.,]","",text))) + " dong"
    text = AMOUNT.sub(lambda m: cardinal(int(re.sub('[.,]', '', m[1]))) + ' dong', text)
    text = MEASURE.sub(measure,text)
    text = re.sub(r'\b1/2\b','one half',text)
    text = re.sub(r'\b1/4\b','one quarter',text)
    text = re.sub(r'\b3/4\b','three quarters',text)
    text = re.sub(r'\be\.g\.', 'for example', text, flags=re.I)
    text = re.sub(r'\bi\.e\.', 'that is', text, flags=re.I)
    for abbr, words in {'VND':'Vietnamese dong','THCS':'secondary school','UK':'United Kingdom','QR':'Q R'}.items():
        text = re.sub(r'\b'+abbr+r'\b',words,text)
    return ' '.join(text.replace('&',' and ').replace('/',' or ').split())

if __name__ == '__main__':
    if sys.argv[1:] != ['--json']:
        raise SystemExit('Pass --json and an array of input strings on stdin.')
    result=[]
    for phrase in json.load(sys.stdin):
        try:
            result.append(for_speech(phrase))
        except ValueError:
            result.append(None)
    print(json.dumps(result,ensure_ascii=True))
