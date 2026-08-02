/**
 * Convert number amount to Thai Baht text representation
 * Example: 1234.50 -> "หนึ่งพันสองร้อยสามสิบสี่บาทห้าสิบสตางค์"
 * Example: 100.00 -> "หนึ่งร้อยบาทถ้วน"
 */

const THAI_NUMBERS = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const THAI_UNITS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

function convertGroup(numStr: string): string {
  let result = '';
  const len = numStr.length;

  for (let i = 0; i < len; i++) {
    const digit = parseInt(numStr.charAt(i), 10);
    const pos = len - i - 1;

    if (digit === 0) continue;

    if (pos === 0 && digit === 1 && len > 1) {
      result += 'เอ็ด';
    } else if (pos === 1 && digit === 1) {
      result += 'สิบ';
    } else if (pos === 1 && digit === 2) {
      result += 'ยี่สิบ';
    } else {
      result += THAI_NUMBERS[digit] + THAI_UNITS[pos];
    }
  }

  return result;
}

export function bahtText(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return 'ศูนย์บาทถ้วน';
  }

  // Round to 2 decimal places
  const rounded = (Math.round(amount * 100) / 100).toFixed(2);
  const [bahtPart, satangPart] = rounded.split('.');

  const bahtNum = parseInt(bahtPart, 10);
  const satangNum = parseInt(satangPart, 10);

  if (bahtNum === 0 && satangNum === 0) {
    return 'ศูนย์บาทถ้วน';
  }

  let result = '';

  if (bahtNum > 0) {
    let strBaht = bahtNum.toString();
    // Process in groups of 6 digits (ล้าน)
    let millionGroups: string[] = [];
    while (strBaht.length > 0) {
      if (strBaht.length > 6) {
        millionGroups.unshift(strBaht.substring(strBaht.length - 6));
        strBaht = strBaht.substring(0, strBaht.length - 6);
      } else {
        millionGroups.unshift(strBaht);
        strBaht = '';
      }
    }

    for (let i = 0; i < millionGroups.length; i++) {
      result += convertGroup(millionGroups[i]);
      if (i < millionGroups.length - 1) {
        result += 'ล้าน';
      }
    }
    result += 'บาท';
  }

  if (satangNum === 0) {
    result += 'ถ้วน';
  } else {
    result += convertGroup(satangPart) + 'สตางค์';
  }

  return result;
}
