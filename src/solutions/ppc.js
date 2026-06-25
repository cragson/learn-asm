/*
 * learn-asm — PowerPC (32-bit) starter skeletons + reference solutions.
 * ABI: integer args in r3..r10, return in r3, link register lr, return via blr.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  ASM.starters = ASM.starters || {}; ASM.solutions = ASM.solutions || {};

  ASM.starters.ppc = {
    add: 'add:\n    # args: r3 = a, r4 = b   |   return in r3\n    \n    blr\n',
    max2: 'max2:\n    # args: r3 = a, r4 = b   |   return in r3\n    \n    blr\n',
    abs_val: 'abs_val:\n    # arg: r3 = a   |   return in r3\n    \n    blr\n',
    is_even: 'is_even:\n    # arg: r3 = a   |   return 1/0 in r3\n    \n    blr\n',
    square: 'square:\n    # arg: r3 = a   |   return in r3\n    \n    blr\n',
    factorial: 'factorial:\n    # arg: r3 = n   |   return n! in r3\n    \n    blr\n',
    count_bits: 'count_bits:\n    # arg: r3 = x   |   return popcount in r3\n    \n    blr\n',
    gcd: 'gcd:\n    # args: r3 = a, r4 = b   |   return gcd in r3\n    \n    blr\n',
    array_sum: 'array_sum:\n    # args: r3 = pointer, r4 = n   |   return sum in r3\n    # element i is at lwz rX, (i*4)(r3)\n    \n    blr\n',
    strlen_: 'strlen_:\n    # arg: r3 = pointer to string   |   return length in r3\n    # load a byte with: lbz rX, 0(rY)\n    \n    blr\n'
  };

  ASM.solutions.ppc = {
    add:
      'add:\n' +
      '    add  r3, r3, r4\n' +
      '    blr\n',
    max2:
      'max2:\n' +
      '    cmpw  r3, r4       # compare a, b\n' +
      '    bge   .done        # if a >= b keep a\n' +
      '    mr    r3, r4       # else take b\n' +
      '.done:\n' +
      '    blr\n',
    abs_val:
      'abs_val:\n' +
      '    srawi r4, r3, 31   # r4 = (a < 0) ? -1 : 0\n' +
      '    xor   r3, r3, r4   # flip bits if negative\n' +
      '    subf  r3, r4, r3   # r3 = r3 - r4 (add 1 if negative)\n' +
      '    blr\n',
    is_even:
      'is_even:\n' +
      '    andi. r3, r3, 1    # 1 if odd, 0 if even\n' +
      '    xori  r3, r3, 1    # flip -> 1 if even\n' +
      '    blr\n',
    square:
      'square:\n' +
      '    mullw r3, r3, r3\n' +
      '    blr\n',
    factorial:
      'factorial:\n' +
      '    li    r4, 1        # result\n' +
      '.loop:\n' +
      '    cmpwi r3, 0\n' +
      '    beq   .done\n' +
      '    mullw r4, r4, r3\n' +
      '    addi  r3, r3, -1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n',
    count_bits:
      'count_bits:\n' +
      '    li    r4, 0        # count = 0\n' +
      '.loop:\n' +
      '    cmpwi r3, 0\n' +
      '    beq   .done\n' +
      '    andi. r5, r3, 1\n' +
      '    add   r4, r4, r5\n' +
      '    srwi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n',
    gcd:
      'gcd:\n' +
      '.loop:\n' +
      '    cmpwi r4, 0\n' +
      '    beq   .done\n' +
      '    divw  r5, r3, r4   # r5 = a / b\n' +
      '    mullw r5, r5, r4   # r5 = (a/b)*b\n' +
      '    subf  r5, r5, r3   # r5 = a - (a/b)*b = a % b\n' +
      '    mr    r3, r4       # a = b\n' +
      '    mr    r4, r5       # b = a % b\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    array_sum:
      'array_sum:\n' +
      '    li    r5, 0        # sum = 0\n' +
      '    li    r6, 0        # i = 0\n' +
      '.loop:\n' +
      '    cmpw  r6, r4\n' +
      '    bge   .done\n' +
      '    lwz   r7, 0(r3)    # load a[i]\n' +
      '    add   r5, r5, r7\n' +
      '    addi  r3, r3, 4    # advance pointer by one int\n' +
      '    addi  r6, r6, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r5\n' +
      '    blr\n',
    strlen_:
      'strlen_:\n' +
      '    li    r4, 0        # length = 0\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    addi  r4, r4, 1\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n'
  };

  // ---- newer exercises ----------------------------------------------
  Object.assign(ASM.starters.ppc, {
    negate: 'negate:\n    # r3 = a   |   return in r3\n    \n    blr\n',
    min2: 'min2:\n    # args: r3 = a, r4 = b   |   return in r3\n    \n    blr\n',
    clamp: 'clamp:\n    # args: r3 = x, r4 = lo, r5 = hi   |   return in r3\n    \n    blr\n',
    is_power_of_two: 'is_power_of_two:\n    # r3 = x   |   return 1/0 in r3\n    \n    blr\n',
    reverse_bits: 'reverse_bits:\n    # r3 = x   |   return reversed bits in r3\n    \n    blr\n',
    fib: 'fib:\n    # r3 = n   |   return fib(n) in r3\n    \n    blr\n',
    power: 'power:\n    # args: r3 = base, r4 = exp   |   return in r3\n    \n    blr\n',
    array_max: 'array_max:\n    # args: r3 = pointer, r4 = n   |   return max in r3\n    \n    blr\n',
    to_upper: 'to_upper:\n    # r3 = pointer to string (modify in place)\n    \n    blr\n',
    strcmp_: 'strcmp_:\n    # args: r3 = a, r4 = b   |   return byte difference in r3\n    \n    blr\n',
    otp_xor: 'otp_xor:\n    # args: r3 = buf, r4 = n, r5 = key (modify buf in place)\n    \n    blr\n',
    fnv1a: 'fnv1a:\n    # r3 = pointer to string   |   return hash in r3\n    # seed 0x811c9dc5, prime 0x01000193\n    \n    blr\n'
  });

  Object.assign(ASM.solutions.ppc, {
    negate:
      'negate:\n' +
      '    neg   r3, r3\n' +
      '    blr\n',
    min2:
      'min2:\n' +
      '    cmpw  r3, r4       # compare a, b\n' +
      '    ble   .done        # if a <= b keep a\n' +
      '    mr    r3, r4       # else take b\n' +
      '.done:\n' +
      '    blr\n',
    clamp:
      'clamp:\n' +
      '    cmpw  r3, r4       # x vs lo\n' +
      '    bge   .chkhi       # if x >= lo, check high\n' +
      '    mr    r3, r4       # x < lo -> lo\n' +
      '    blr\n' +
      '.chkhi:\n' +
      '    cmpw  r3, r5       # x vs hi\n' +
      '    ble   .done        # if x <= hi keep x\n' +
      '    mr    r3, r5       # x > hi -> hi\n' +
      '.done:\n' +
      '    blr\n',
    is_power_of_two:
      'is_power_of_two:\n' +
      '    cmpwi r3, 0\n' +
      '    beq   .zero        # 0 is not a power of two\n' +
      '    addi  r4, r3, -1   # x - 1\n' +
      '    and   r4, r3, r4   # x & (x-1)\n' +
      '    cmpwi r4, 0\n' +
      '    bne   .zero\n' +
      '    li    r3, 1\n' +
      '    blr\n' +
      '.zero:\n' +
      '    li    r3, 0\n' +
      '    blr\n',
    reverse_bits:
      'reverse_bits:\n' +
      '    li    r4, 0        # r = 0\n' +
      '    li    r5, 32       # count\n' +
      '.loop:\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    slwi  r4, r4, 1    # r <<= 1\n' +
      '    andi. r6, r3, 1    # x & 1\n' +
      '    or    r4, r4, r6   # r |= (x & 1)\n' +
      '    srwi  r3, r3, 1    # x >>= 1 (logical)\n' +
      '    addi  r5, r5, -1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n',
    fib:
      'fib:\n' +
      '    li    r4, 0        # a = 0\n' +
      '    li    r5, 1        # b = 1\n' +
      '.loop:\n' +
      '    cmpwi r3, 0\n' +
      '    ble   .done\n' +
      '    add   r6, r4, r5   # t = a + b\n' +
      '    mr    r4, r5       # a = b\n' +
      '    mr    r5, r6       # b = t\n' +
      '    addi  r3, r3, -1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n',
    power:
      'power:\n' +
      '    li    r5, 1        # r = 1\n' +
      '.loop:\n' +
      '    cmpwi r4, 0\n' +
      '    ble   .done\n' +
      '    mullw r5, r5, r3   # r *= base\n' +
      '    addi  r4, r4, -1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r5\n' +
      '    blr\n',
    array_max:
      'array_max:\n' +
      '    lwz   r5, 0(r3)    # m = a[0]\n' +
      '    li    r6, 1        # i = 1\n' +
      '    addi  r3, r3, 4    # advance to a[1]\n' +
      '.loop:\n' +
      '    cmpw  r6, r4\n' +
      '    bge   .done\n' +
      '    lwz   r7, 0(r3)    # a[i]\n' +
      '    cmpw  r7, r5\n' +
      '    ble   .skip\n' +
      '    mr    r5, r7       # keep the larger\n' +
      '.skip:\n' +
      '    addi  r3, r3, 4\n' +
      '    addi  r6, r6, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r5\n' +
      '    blr\n',
    to_upper:
      'to_upper:\n' +
      '.loop:\n' +
      '    lbz   r4, 0(r3)\n' +
      '    cmpwi r4, 0\n' +
      '    beq   .done\n' +
      '    cmpwi r4, 0x61     # \'a\'\n' +
      '    blt   .next\n' +
      '    cmpwi r4, 0x7a     # \'z\'\n' +
      '    bgt   .next\n' +
      '    addi  r4, r4, -0x20\n' +
      '    stb   r4, 0(r3)\n' +
      '.next:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    strcmp_:
      'strcmp_:\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    lbz   r6, 0(r4)\n' +
      '    cmpw  r5, r6\n' +
      '    bne   .diff\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .equal\n' +
      '    addi  r3, r3, 1\n' +
      '    addi  r4, r4, 1\n' +
      '    b     .loop\n' +
      '.diff:\n' +
      '    subf  r3, r6, r5   # r5 - r6\n' +
      '    blr\n' +
      '.equal:\n' +
      '    li    r3, 0\n' +
      '    blr\n',
    otp_xor:
      'otp_xor:\n' +
      '    li    r6, 0        # i = 0\n' +
      '.loop:\n' +
      '    cmpw  r6, r4\n' +
      '    bge   .done\n' +
      '    lbz   r7, 0(r3)\n' +
      '    xor   r7, r7, r5   # ^ key (low byte; stb masks)\n' +
      '    stb   r7, 0(r3)\n' +
      '    addi  r3, r3, 1\n' +
      '    addi  r6, r6, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    fnv1a:
      'fnv1a:\n' +
      '    lis   r5, 0x811C   # h = 0x811C9DC5\n' +
      '    ori   r5, r5, 0x9DC5\n' +
      '    lis   r6, 0x0100   # prime = 0x01000193\n' +
      '    ori   r6, r6, 0x0193\n' +
      '.loop:\n' +
      '    lbz   r4, 0(r3)\n' +
      '    cmpwi r4, 0\n' +
      '    beq   .done\n' +
      '    xor   r5, r5, r4   # h ^= byte\n' +
      '    mullw r5, r5, r6   # h *= prime (low 32 bits)\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r5\n' +
      '    blr\n'
  });

  // ---- cryptography exercises ---------------------------------------
  Object.assign(ASM.starters.ppc, {
    caesar: 'caesar:\n    # args: r3 = string, r4 = shift (0..25)   (modify in place)\n    \n    blr\n',
    rot13: 'rot13:\n    # arg: r3 = string   (modify in place)\n    \n    blr\n',
    subst: 'subst:\n    # args: r3 = string, r4 = 26-byte table for a..z   (modify in place)\n    \n    blr\n',
    vigenere: 'vigenere:\n    # args: r3 = string (a..z), r4 = key (a..z, repeats)   (modify in place)\n    \n    blr\n',
    xor_repeat: 'xor_repeat:\n    # args: r3 = buf, r4 = n, r5 = key, r6 = klen   (modify buf in place)\n    \n    blr\n',
    djb2: 'djb2:\n    # arg: r3 = string   |   return hash in r3\n    \n    blr\n',
    adler32: 'adler32:\n    # arg: r3 = string   |   return checksum in r3\n    \n    blr\n',
    crc32: 'crc32:\n    # arg: r3 = string   |   return CRC-32 in r3\n    \n    blr\n'
  });

  Object.assign(ASM.solutions.ppc, {
    caesar:
      'caesar:\n' +
      '    # r3 = s, r4 = shift\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    cmpwi r5, 0x61     # \'a\'\n' +
      '    blt   .upper\n' +
      '    cmpwi r5, 0x7a     # \'z\'\n' +
      '    bgt   .next\n' +
      '    addi  r5, r5, -0x61\n' +
      '    add   r5, r5, r4\n' +
      '    cmpwi r5, 26\n' +
      '    blt   .lst\n' +
      '    addi  r5, r5, -26\n' +
      '.lst:\n' +
      '    addi  r5, r5, 0x61\n' +
      '    stb   r5, 0(r3)\n' +
      '    b     .next\n' +
      '.upper:\n' +
      '    cmpwi r5, 0x41     # \'A\'\n' +
      '    blt   .next\n' +
      '    cmpwi r5, 0x5a     # \'Z\'\n' +
      '    bgt   .next\n' +
      '    addi  r5, r5, -0x41\n' +
      '    add   r5, r5, r4\n' +
      '    cmpwi r5, 26\n' +
      '    blt   .ust\n' +
      '    addi  r5, r5, -26\n' +
      '.ust:\n' +
      '    addi  r5, r5, 0x41\n' +
      '    stb   r5, 0(r3)\n' +
      '.next:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    rot13:
      'rot13:\n' +
      '    # r3 = s\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    cmpwi r5, 0x61     # \'a\'\n' +
      '    blt   .upper\n' +
      '    cmpwi r5, 0x7a     # \'z\'\n' +
      '    bgt   .next\n' +
      '    addi  r5, r5, -0x61\n' +
      '    addi  r5, r5, 13\n' +
      '    cmpwi r5, 26\n' +
      '    blt   .lst\n' +
      '    addi  r5, r5, -26\n' +
      '.lst:\n' +
      '    addi  r5, r5, 0x61\n' +
      '    stb   r5, 0(r3)\n' +
      '    b     .next\n' +
      '.upper:\n' +
      '    cmpwi r5, 0x41     # \'A\'\n' +
      '    blt   .next\n' +
      '    cmpwi r5, 0x5a     # \'Z\'\n' +
      '    bgt   .next\n' +
      '    addi  r5, r5, -0x41\n' +
      '    addi  r5, r5, 13\n' +
      '    cmpwi r5, 26\n' +
      '    blt   .ust\n' +
      '    addi  r5, r5, -26\n' +
      '.ust:\n' +
      '    addi  r5, r5, 0x41\n' +
      '    stb   r5, 0(r3)\n' +
      '.next:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    subst:
      'subst:\n' +
      '    # r3 = s, r4 = table\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    cmpwi r5, 0x61     # \'a\'\n' +
      '    blt   .next\n' +
      '    cmpwi r5, 0x7a     # \'z\'\n' +
      '    bgt   .next\n' +
      '    addi  r5, r5, -0x61\n' +
      '    lbzx  r5, r4, r5   # table[c - \'a\']\n' +
      '    stb   r5, 0(r3)\n' +
      '.next:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    vigenere:
      'vigenere:\n' +
      '    # r3 = s, r4 = key\n' +
      '    li    r6, 0        # ki = 0\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    lbzx  r7, r4, r6   # key[ki]\n' +
      '    addi  r5, r5, -0x61\n' +
      '    add   r5, r5, r7\n' +
      '    addi  r5, r5, -0x61\n' +
      '    cmpwi r5, 26\n' +
      '    blt   .st\n' +
      '    addi  r5, r5, -26\n' +
      '.st:\n' +
      '    addi  r5, r5, 0x61\n' +
      '    stb   r5, 0(r3)\n' +
      '    addi  r6, r6, 1    # ki++\n' +
      '    lbzx  r7, r4, r6   # key[ki]\n' +
      '    cmpwi r7, 0\n' +
      '    bne   .noreset\n' +
      '    li    r6, 0        # wrap key index\n' +
      '.noreset:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    xor_repeat:
      'xor_repeat:\n' +
      '    # r3 = buf, r4 = n, r5 = key, r6 = klen\n' +
      '    li    r7, 0        # i = 0\n' +
      '    li    r8, 0        # ki = 0\n' +
      '.loop:\n' +
      '    cmpw  r7, r4\n' +
      '    bge   .done\n' +
      '    lbz   r9, 0(r3)\n' +
      '    lbzx  r10, r5, r8  # key[ki]\n' +
      '    xor   r9, r9, r10\n' +
      '    stb   r9, 0(r3)\n' +
      '    addi  r8, r8, 1    # ki++\n' +
      '    cmpw  r8, r6\n' +
      '    bne   .noreset\n' +
      '    li    r8, 0\n' +
      '.noreset:\n' +
      '    addi  r3, r3, 1\n' +
      '    addi  r7, r7, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    djb2:
      'djb2:\n' +
      '    # r3 = s\n' +
      '    li    r4, 0\n' +
      '    ori   r4, r4, 5381 # h = 5381\n' +
      '.loop:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    slwi  r6, r4, 5    # h << 5\n' +
      '    add   r6, r6, r4   # + h  => h*33\n' +
      '    add   r4, r6, r5   # + byte\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    mr    r3, r4\n' +
      '    blr\n',
    adler32:
      'adler32:\n' +
      '    # r3 = s\n' +
      '    li    r4, 1        # a = 1\n' +
      '    li    r5, 0        # b = 0\n' +
      '    li    r7, 0        # build 65521\n' +
      '    ori   r7, r7, 0xFFF1\n' +
      '.loop:\n' +
      '    lbz   r6, 0(r3)\n' +
      '    cmpwi r6, 0\n' +
      '    beq   .done\n' +
      '    add   r4, r4, r6   # a += byte\n' +
      '    cmplw r4, r7\n' +
      '    blt   .aok\n' +
      '    subf  r4, r7, r4   # a -= 65521\n' +
      '.aok:\n' +
      '    add   r5, r5, r4   # b += a\n' +
      '    cmplw r5, r7\n' +
      '    blt   .bok\n' +
      '    subf  r5, r7, r5   # b -= 65521\n' +
      '.bok:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    slwi  r5, r5, 16   # b << 16\n' +
      '    or    r3, r5, r4   # (b<<16) | a\n' +
      '    blr\n',
    crc32:
      'crc32:\n' +
      '    # r3 = s\n' +
      '    li    r4, -1       # crc = 0xFFFFFFFF\n' +
      '    lis   r7, 0xEDB8   # poly = 0xEDB88320\n' +
      '    ori   r7, r7, 0x8320\n' +
      '.byte:\n' +
      '    lbz   r5, 0(r3)\n' +
      '    cmpwi r5, 0\n' +
      '    beq   .done\n' +
      '    xor   r4, r4, r5   # crc ^= byte\n' +
      '    li    r6, 8        # bit counter\n' +
      '.bit:\n' +
      '    andi. r8, r4, 1\n' +
      '    srwi  r4, r4, 1    # crc >>= 1 (logical)\n' +
      '    cmpwi r8, 0\n' +
      '    beq   .bn\n' +
      '    xor   r4, r4, r7   # crc ^= poly\n' +
      '.bn:\n' +
      '    addi  r6, r6, -1\n' +
      '    cmpwi r6, 0\n' +
      '    bne   .bit\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .byte\n' +
      '.done:\n' +
      '    nor   r3, r4, r4   # return ~crc\n' +
      '    blr\n'
  });

  // ---- advanced crypto / encoding / number theory (ppc) -------------
  Object.assign(ASM.starters.ppc, {
    hex_encode: 'hex_encode:\n    # r3 = in, r4 = n, r5 = out (2*n bytes)\n    \n    blr\n',
    base64_encode: 'base64_encode:\n    # r3 = in, r4 = n, r5 = out, r6 = alphabet[64]\n    \n    blr\n',
    affine: 'affine:\n    # r3 = s, r4 = a, r5 = b (modify in place)\n    \n    blr\n',
    tea: 'tea_encrypt:\n    # r3 = v[2], r4 = key[4] (encrypt block in place)\n    \n    blr\n',
    rc4: 'rc4:\n    # r3 = key, r4 = klen, r5 = buf, r6 = n, r7 = S[256] scratch\n    \n    blr\n',
    lcg: 'lcg:\n    # r3 = x   |   return next state in r3\n    \n    blr\n'
  });

  Object.assign(ASM.solutions.ppc, {
    hex_encode:
      'hex_encode:\n' +
      '    # r3 = in, r4 = n, r5 = out\n' +
      '    li    r6, 0        # i = 0\n' +
      '.loop:\n' +
      '    cmpw  r6, r4\n' +
      '    bge   .done\n' +
      '    lbz   r7, 0(r3)    # in[i]\n' +
      '    srwi  r8, r7, 4    # hi nibble\n' +
      '    andi. r8, r8, 0xF\n' +
      '    addi  r9, r8, 0x30\n' +
      '    cmpwi r8, 10\n' +
      '    blt   .hi\n' +
      '    addi  r9, r9, 39   # \'a\'-10-\'0\'\n' +
      '.hi:\n' +
      '    stb   r9, 0(r5)    # out[2*i]\n' +
      '    andi. r8, r7, 0xF  # lo nibble\n' +
      '    addi  r9, r8, 0x30\n' +
      '    cmpwi r8, 10\n' +
      '    blt   .lo\n' +
      '    addi  r9, r9, 39\n' +
      '.lo:\n' +
      '    stb   r9, 1(r5)    # out[2*i+1]\n' +
      '    addi  r3, r3, 1\n' +
      '    addi  r5, r5, 2\n' +
      '    addi  r6, r6, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    base64_encode:
      'base64_encode:\n' +
      '    # r3 = in, r4 = n, r5 = out, r6 = alphabet\n' +
      '    li    r7, 0        # i = 0\n' +
      '.loop:\n' +
      '    cmpw  r7, r4\n' +
      '    bge   .done\n' +
      '    subf  r8, r7, r4   # rem = n - i\n' +
      '    lbz   r9, 0(r3)    # b0\n' +
      '    slwi  r9, r9, 16   # v = b0 << 16\n' +
      '    cmpwi r8, 2\n' +
      '    blt   .emit\n' +
      '    lbz   r10, 1(r3)   # b1\n' +
      '    slwi  r10, r10, 8\n' +
      '    or    r9, r9, r10\n' +
      '    cmpwi r8, 3\n' +
      '    blt   .emit\n' +
      '    lbz   r10, 2(r3)   # b2\n' +
      '    or    r9, r9, r10\n' +
      '.emit:\n' +
      '    srwi  r10, r9, 18  # char0\n' +
      '    andi. r10, r10, 63\n' +
      '    lbzx  r10, r6, r10\n' +
      '    stb   r10, 0(r5)\n' +
      '    srwi  r10, r9, 12  # char1\n' +
      '    andi. r10, r10, 63\n' +
      '    lbzx  r10, r6, r10\n' +
      '    stb   r10, 1(r5)\n' +
      '    cmpwi r8, 2        # char2\n' +
      '    blt   .c2pad\n' +
      '    srwi  r10, r9, 6\n' +
      '    andi. r10, r10, 63\n' +
      '    lbzx  r10, r6, r10\n' +
      '    stb   r10, 2(r5)\n' +
      '    b     .c3\n' +
      '.c2pad:\n' +
      '    li    r10, 0x3D    # \'=\'\n' +
      '    stb   r10, 2(r5)\n' +
      '.c3:\n' +
      '    cmpwi r8, 3        # char3\n' +
      '    blt   .c3pad\n' +
      '    andi. r10, r9, 63\n' +
      '    lbzx  r10, r6, r10\n' +
      '    stb   r10, 3(r5)\n' +
      '    b     .adv\n' +
      '.c3pad:\n' +
      '    li    r10, 0x3D\n' +
      '    stb   r10, 3(r5)\n' +
      '.adv:\n' +
      '    addi  r3, r3, 3\n' +
      '    addi  r5, r5, 4\n' +
      '    addi  r7, r7, 3\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    affine:
      'affine:\n' +
      '    # r3 = s, r4 = a, r5 = b\n' +
      '.loop:\n' +
      '    lbz   r6, 0(r3)\n' +
      '    cmpwi r6, 0\n' +
      '    beq   .done\n' +
      '    cmpwi r6, 0x61     # \'a\'\n' +
      '    blt   .next\n' +
      '    cmpwi r6, 0x7a     # \'z\'\n' +
      '    bgt   .next\n' +
      '    addi  r6, r6, -0x61   # x = c - \'a\'\n' +
      '    mullw r6, r6, r4      # a*x\n' +
      '    add   r6, r6, r5      # + b\n' +
      '.mod:\n' +
      '    cmpwi r6, 26\n' +
      '    blt   .modd\n' +
      '    addi  r6, r6, -26     # reduce mod 26\n' +
      '    b     .mod\n' +
      '.modd:\n' +
      '    addi  r6, r6, 0x61\n' +
      '    stb   r6, 0(r3)\n' +
      '.next:\n' +
      '    addi  r3, r3, 1\n' +
      '    b     .loop\n' +
      '.done:\n' +
      '    blr\n',
    tea:
      'tea_encrypt:\n' +
      '    # r3 = v, r4 = key\n' +
      '    lwz   r5, 0(r3)    # v0\n' +
      '    lwz   r6, 4(r3)    # v1\n' +
      '    li    r7, 0        # sum = 0\n' +
      '    lis   r8, 0x9E37   # delta = 0x9E3779B9\n' +
      '    ori   r8, r8, 0x79B9\n' +
      '    li    r9, 32       # rounds\n' +
      '.round:\n' +
      '    add   r7, r7, r8   # sum += delta\n' +
      '    slwi  r10, r6, 4   # v1 << 4\n' +
      '    lwz   r11, 0(r4)   # k0\n' +
      '    add   r10, r10, r11   # (v1<<4)+k0\n' +
      '    add   r12, r6, r7  # v1+sum\n' +
      '    xor   r10, r10, r12\n' +
      '    srwi  r12, r6, 5   # v1 >> 5 (logical)\n' +
      '    lwz   r11, 4(r4)   # k1\n' +
      '    add   r12, r12, r11   # (v1>>5)+k1\n' +
      '    xor   r10, r10, r12\n' +
      '    add   r5, r5, r10  # v0 +=\n' +
      '    slwi  r10, r5, 4   # v0 << 4\n' +
      '    lwz   r11, 8(r4)   # k2\n' +
      '    add   r10, r10, r11   # (v0<<4)+k2\n' +
      '    add   r12, r5, r7  # v0+sum\n' +
      '    xor   r10, r10, r12\n' +
      '    srwi  r12, r5, 5   # v0 >> 5 (logical)\n' +
      '    lwz   r11, 12(r4)  # k3\n' +
      '    add   r12, r12, r11   # (v0>>5)+k3\n' +
      '    xor   r10, r10, r12\n' +
      '    add   r6, r6, r10  # v1 +=\n' +
      '    addi  r9, r9, -1\n' +
      '    cmpwi r9, 0\n' +
      '    bne   .round\n' +
      '    stw   r5, 0(r3)\n' +
      '    stw   r6, 4(r3)\n' +
      '    blr\n',
    rc4:
      'rc4:\n' +
      '    # r3 = key, r4 = klen, r5 = buf, r6 = n, r7 = S\n' +
      '    li    r8, 0        # i\n' +
      '.init:\n' +
      '    add   r14, r7, r8  # &S[i]\n' +
      '    stb   r8, 0(r14)   # S[i] = i\n' +
      '    addi  r8, r8, 1\n' +
      '    cmpwi r8, 256\n' +
      '    blt   .init\n' +
      '    li    r8, 0        # i\n' +
      '    li    r9, 0        # j\n' +
      '    li    r10, 0       # ki\n' +
      '.ksa:\n' +
      '    add   r14, r7, r8  # &S[i]\n' +
      '    lbz   r11, 0(r14)  # S[i]\n' +
      '    add   r9, r9, r11  # j += S[i]\n' +
      '    lbzx  r12, r3, r10 # key[ki]\n' +
      '    add   r9, r9, r12  # j += key[ki]\n' +
      '    andi. r9, r9, 255  # j &= 255\n' +
      '    add   r15, r7, r9  # &S[j]\n' +
      '    lbz   r12, 0(r15)  # S[j]\n' +
      '    stb   r12, 0(r14)  # S[i] = S[j]\n' +
      '    stb   r11, 0(r15)  # S[j] = old S[i]\n' +
      '    addi  r10, r10, 1  # ki++\n' +
      '    cmpw  r10, r4\n' +
      '    bne   .kski\n' +
      '    li    r10, 0       # ki wraps at klen\n' +
      '.kski:\n' +
      '    addi  r8, r8, 1\n' +
      '    cmpwi r8, 256\n' +
      '    blt   .ksa\n' +
      '    li    r8, 0        # k\n' +
      '    li    r9, 0        # i\n' +
      '    li    r10, 0       # j\n' +
      '.prga:\n' +
      '    cmpw  r8, r6       # k < n\n' +
      '    bge   .done\n' +
      '    addi  r9, r9, 1\n' +
      '    andi. r9, r9, 255  # i = (i+1)&255\n' +
      '    add   r14, r7, r9  # &S[i]\n' +
      '    lbz   r11, 0(r14)  # S[i]\n' +
      '    add   r10, r10, r11\n' +
      '    andi. r10, r10, 255   # j = (j+S[i])&255\n' +
      '    add   r15, r7, r10 # &S[j]\n' +
      '    lbz   r12, 0(r15)  # S[j]\n' +
      '    stb   r12, 0(r14)  # swap S[i],S[j]\n' +
      '    stb   r11, 0(r15)\n' +
      '    add   r11, r11, r12   # S[i]+S[j]\n' +
      '    andi. r11, r11, 255\n' +
      '    lbzx  r11, r7, r11 # keystream byte\n' +
      '    add   r16, r5, r8  # &buf[k]\n' +
      '    lbz   r12, 0(r16)  # buf[k]\n' +
      '    xor   r12, r12, r11\n' +
      '    stb   r12, 0(r16)  # buf[k] ^= keystream\n' +
      '    addi  r8, r8, 1\n' +
      '    b     .prga\n' +
      '.done:\n' +
      '    blr\n',
    lcg:
      'lcg:\n' +
      '    lis   r4, 0x0019   # 1664525\n' +
      '    ori   r4, r4, 0x660D\n' +
      '    mullw r3, r3, r4\n' +
      '    lis   r4, 0x3C6E   # 1013904223\n' +
      '    ori   r4, r4, 0xF35F\n' +
      '    add   r3, r3, r4\n' +
      '    blr\n'
  });
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
