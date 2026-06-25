/*
 * learn-asm — ARM (AArch32) starter skeletons + reference solutions.
 * ABI: AAPCS. Integer args: r0, r1, r2, r3. Return: r0. Return via: bx lr.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  ASM.starters = ASM.starters || {}; ASM.solutions = ASM.solutions || {};

  ASM.starters.arm = {
    add: 'add:\n    @ args: r0 = a, r1 = b   |   return in r0\n    \n    bx lr\n',
    max2: 'max2:\n    @ args: r0 = a, r1 = b   |   return in r0\n    \n    bx lr\n',
    abs_val: 'abs_val:\n    @ arg: r0 = a   |   return in r0\n    \n    bx lr\n',
    is_even: 'is_even:\n    @ arg: r0 = a   |   return 1/0 in r0\n    \n    bx lr\n',
    square: 'square:\n    @ arg: r0 = a   |   return in r0\n    \n    bx lr\n',
    factorial: 'factorial:\n    @ arg: r0 = n   |   return n! in r0\n    \n    bx lr\n',
    count_bits: 'count_bits:\n    @ arg: r0 = x   |   return popcount in r0\n    \n    bx lr\n',
    gcd: 'gcd:\n    @ args: r0 = a, r1 = b   |   return gcd in r0\n    \n    bx lr\n',
    array_sum: 'array_sum:\n    @ args: r0 = pointer, r1 = n   |   return sum in r0\n    @ element i is at [r0 + i*4]\n    \n    bx lr\n',
    strlen_: 'strlen_:\n    @ arg: r0 = pointer to string   |   return length in r0\n    @ load a byte with: ldrb r2, [r0, r1]\n    \n    bx lr\n'
  };

  ASM.solutions.arm = {
    add:
      'add:\n' +
      '    add  r0, r0, r1\n' +
      '    bx   lr\n',
    max2:
      'max2:\n' +
      '    cmp  r0, r1        @ compare a, b\n' +
      '    movlt r0, r1       @ if a < b, take b\n' +
      '    bx   lr\n',
    abs_val:
      'abs_val:\n' +
      '    asr  r1, r0, #31   @ r1 = (a<0) ? -1 : 0\n' +
      '    eor  r0, r0, r1    @ flip bits if negative\n' +
      '    sub  r0, r0, r1    @ add 1 if negative\n' +
      '    bx   lr\n',
    is_even:
      'is_even:\n' +
      '    and  r0, r0, #1    @ 1 if odd, 0 if even\n' +
      '    eor  r0, r0, #1    @ flip -> 1 if even\n' +
      '    bx   lr\n',
    square:
      'square:\n' +
      '    mul  r0, r0, r0\n' +
      '    bx   lr\n',
    factorial:
      'factorial:\n' +
      '    mov  r1, r0        @ counter = n\n' +
      '    mov  r0, #1        @ result = 1\n' +
      '.loop:\n' +
      '    cmp  r1, #0\n' +
      '    beq  .done\n' +
      '    mul  r0, r0, r1\n' +
      '    sub  r1, r1, #1\n' +
      '    b    .loop\n' +
      '.done:\n' +
      '    bx   lr\n',
    count_bits:
      'count_bits:\n' +
      '    mov  r1, #0        @ count = 0\n' +
      '.loop:\n' +
      '    cmp  r0, #0\n' +
      '    beq  .done\n' +
      '    and  r2, r0, #1\n' +
      '    add  r1, r1, r2\n' +
      '    lsr  r0, r0, #1\n' +
      '    b    .loop\n' +
      '.done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n',
    gcd:
      'gcd:\n' +
      '.loop:\n' +
      '    cmp  r1, #0\n' +
      '    beq  .done\n' +
      '    @ r2 = a % b  (signed), via r3 = a / b\n' +
      '    mov  r2, r0        @ remaining = a\n' +
      '.divloop:\n' +
      '    cmp  r2, r1\n' +
      '    blt  .divdone\n' +
      '    sub  r2, r2, r1\n' +
      '    b    .divloop\n' +
      '.divdone:\n' +
      '    mov  r0, r1        @ a = b\n' +
      '    mov  r1, r2        @ b = a % b\n' +
      '    b    .loop\n' +
      '.done:\n' +
      '    bx   lr\n',
    array_sum:
      'array_sum:\n' +
      '    mov  r2, #0        @ sum = 0\n' +
      '    mov  r3, #0        @ i = 0\n' +
      '.loop:\n' +
      '    cmp  r3, r1\n' +
      '    bge  .done\n' +
      '    ldr  r12, [r0, r3, lsl #2]\n' +
      '    add  r2, r2, r12\n' +
      '    add  r3, r3, #1\n' +
      '    b    .loop\n' +
      '.done:\n' +
      '    mov  r0, r2\n' +
      '    bx   lr\n',
    strlen_:
      'strlen_:\n' +
      '    mov  r1, #0        @ length = 0\n' +
      '.loop:\n' +
      '    ldrb r2, [r0, r1]\n' +
      '    cmp  r2, #0\n' +
      '    beq  .done\n' +
      '    add  r1, r1, #1\n' +
      '    b    .loop\n' +
      '.done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n'
  };

  // ---- newer exercises ----------------------------------------------
  Object.assign(ASM.starters.arm, {
    negate: 'negate:\n    @ arg: r0 = a   |   return in r0\n    \n    bx lr\n',
    min2: 'min2:\n    @ args: r0 = a, r1 = b   |   return in r0\n    \n    bx lr\n',
    clamp: 'clamp:\n    @ args: r0 = x, r1 = lo, r2 = hi   |   return in r0\n    \n    bx lr\n',
    is_power_of_two: 'is_power_of_two:\n    @ arg: r0 = x   |   return 1/0 in r0\n    \n    bx lr\n',
    reverse_bits: 'reverse_bits:\n    @ arg: r0 = x   |   return reversed bits in r0\n    \n    bx lr\n',
    fib: 'fib:\n    @ arg: r0 = n   |   return fib(n) in r0\n    \n    bx lr\n',
    power: 'power:\n    @ args: r0 = base, r1 = exp   |   return in r0\n    \n    bx lr\n',
    array_max: 'array_max:\n    @ args: r0 = pointer, r1 = n   |   return max in r0\n    \n    bx lr\n',
    to_upper: 'to_upper:\n    @ arg: r0 = pointer to string (modify in place)\n    \n    bx lr\n',
    strcmp_: 'strcmp_:\n    @ args: r0 = a, r1 = b   |   return byte difference in r0\n    \n    bx lr\n',
    otp_xor: 'otp_xor:\n    @ args: r0 = buf, r1 = n, r2 = key (modify buf in place)\n    \n    bx lr\n',
    fnv1a: 'fnv1a:\n    @ arg: r0 = pointer to string   |   return hash in r0\n    @ seed 0x811C9DC5, prime 0x01000193\n    \n    bx lr\n'
  });

  Object.assign(ASM.solutions.arm, {
    negate:
      'negate:\n' +
      '    rsb  r0, r0, #0    @ r0 = 0 - a\n' +
      '    bx   lr\n',
    min2:
      'min2:\n' +
      '    cmp  r0, r1        @ compare a, b\n' +
      '    movgt r0, r1       @ if a > b, take b\n' +
      '    bx   lr\n',
    clamp:
      'clamp:\n' +
      '    cmp  r0, r1        @ x < lo ?\n' +
      '    movlt r0, r1       @ x = lo\n' +
      '    cmp  r0, r2        @ x > hi ?\n' +
      '    movgt r0, r2       @ x = hi\n' +
      '    bx   lr\n',
    is_power_of_two:
      'is_power_of_two:\n' +
      '    cmp  r0, #0\n' +
      '    beq  .ipt_zero     @ 0 is not a power of two\n' +
      '    sub  r1, r0, #1    @ x - 1\n' +
      '    and  r1, r1, r0    @ x & (x-1)\n' +
      '    cmp  r1, #0\n' +
      '    beq  .ipt_yes\n' +
      '.ipt_zero:\n' +
      '    mov  r0, #0\n' +
      '    bx   lr\n' +
      '.ipt_yes:\n' +
      '    mov  r0, #1\n' +
      '    bx   lr\n',
    reverse_bits:
      'reverse_bits:\n' +
      '    mov  r1, #0        @ r = 0\n' +
      '    mov  r2, #32       @ counter\n' +
      '.rb_loop:\n' +
      '    cmp  r2, #0\n' +
      '    beq  .rb_done\n' +
      '    lsl  r1, r1, #1    @ r <<= 1\n' +
      '    and  r3, r0, #1    @ low bit of x\n' +
      '    orr  r1, r1, r3    @ r |= low bit\n' +
      '    lsr  r0, r0, #1    @ x >>= 1 (logical)\n' +
      '    sub  r2, r2, #1\n' +
      '    b    .rb_loop\n' +
      '.rb_done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n',
    fib:
      'fib:\n' +
      '    mov  r1, #0        @ a = 0\n' +
      '    mov  r2, #1        @ b = 1\n' +
      '.fib_loop:\n' +
      '    cmp  r0, #0\n' +
      '    ble  .fib_done\n' +
      '    add  r3, r1, r2    @ t = a + b\n' +
      '    mov  r1, r2        @ a = b\n' +
      '    mov  r2, r3        @ b = t\n' +
      '    sub  r0, r0, #1\n' +
      '    b    .fib_loop\n' +
      '.fib_done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n',
    power:
      'power:\n' +
      '    mov  r2, #1        @ r = 1\n' +
      '.pow_loop:\n' +
      '    cmp  r1, #0\n' +
      '    ble  .pow_done\n' +
      '    mul  r2, r2, r0    @ r *= base\n' +
      '    sub  r1, r1, #1\n' +
      '    b    .pow_loop\n' +
      '.pow_done:\n' +
      '    mov  r0, r2\n' +
      '    bx   lr\n',
    array_max:
      'array_max:\n' +
      '    ldr  r2, [r0]      @ m = a[0]\n' +
      '    mov  r3, #1        @ i = 1\n' +
      '.am_loop:\n' +
      '    cmp  r3, r1\n' +
      '    bge  .am_done\n' +
      '    ldr  r12, [r0, r3, lsl #2]\n' +
      '    cmp  r12, r2\n' +
      '    movgt r2, r12      @ keep the larger\n' +
      '    add  r3, r3, #1\n' +
      '    b    .am_loop\n' +
      '.am_done:\n' +
      '    mov  r0, r2\n' +
      '    bx   lr\n',
    to_upper:
      'to_upper:\n' +
      '    mov  r1, #0        @ index\n' +
      '.tu_loop:\n' +
      '    ldrb r2, [r0, r1]\n' +
      '    cmp  r2, #0\n' +
      '    beq  .tu_done\n' +
      '    cmp  r2, #0x61     @ \'a\'\n' +
      '    blt  .tu_next\n' +
      '    cmp  r2, #0x7a     @ \'z\'\n' +
      '    bgt  .tu_next\n' +
      '    sub  r2, r2, #0x20 @ to uppercase\n' +
      '    strb r2, [r0, r1]\n' +
      '.tu_next:\n' +
      '    add  r1, r1, #1\n' +
      '    b    .tu_loop\n' +
      '.tu_done:\n' +
      '    bx   lr\n',
    strcmp_:
      'strcmp_:\n' +
      '.sc_loop:\n' +
      '    ldrb r2, [r0]\n' +
      '    ldrb r3, [r1]\n' +
      '    cmp  r2, r3\n' +
      '    bne  .sc_diff\n' +
      '    cmp  r2, #0\n' +
      '    beq  .sc_equal\n' +
      '    add  r0, r0, #1\n' +
      '    add  r1, r1, #1\n' +
      '    b    .sc_loop\n' +
      '.sc_diff:\n' +
      '    sub  r0, r2, r3\n' +
      '    bx   lr\n' +
      '.sc_equal:\n' +
      '    mov  r0, #0\n' +
      '    bx   lr\n',
    otp_xor:
      'otp_xor:\n' +
      '    mov  r3, #0        @ i = 0\n' +
      '.ox_loop:\n' +
      '    cmp  r3, r1\n' +
      '    bge  .ox_done\n' +
      '    ldrb r12, [r0, r3]\n' +
      '    eor  r12, r12, r2  @ ^ key (low byte)\n' +
      '    strb r12, [r0, r3]\n' +
      '    add  r3, r3, #1\n' +
      '    b    .ox_loop\n' +
      '.ox_done:\n' +
      '    bx   lr\n',
    fnv1a:
      'fnv1a:\n' +
      '    movw r1, #0x9DC5   @ h = 0x811C9DC5\n' +
      '    movt r1, #0x811C\n' +
      '    movw r2, #0x0193   @ prime = 0x01000193\n' +
      '    movt r2, #0x0100\n' +
      '.fnv_loop:\n' +
      '    ldrb r3, [r0]\n' +
      '    cmp  r3, #0\n' +
      '    beq  .fnv_done\n' +
      '    eor  r1, r1, r3    @ h ^= byte\n' +
      '    mul  r1, r1, r2    @ h *= prime (low 32 bits)\n' +
      '    add  r0, r0, #1\n' +
      '    b    .fnv_loop\n' +
      '.fnv_done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n'
  });

  // ---- crypto exercises (arm) ---------------------------------------
  Object.assign(ASM.starters.arm, {
    caesar: 'caesar:\n    @ r0 = string, r1 = shift (0..25) — modify in place\n    \n    bx lr\n',
    rot13: 'rot13:\n    @ r0 = string — modify in place\n    \n    bx lr\n',
    subst: 'subst:\n    @ r0 = string, r1 = 26-byte table for a..z — modify in place\n    \n    bx lr\n',
    vigenere: 'vigenere:\n    @ r0 = string (a..z), r1 = key (a..z, repeats) — modify in place\n    \n    bx lr\n',
    xor_repeat: 'xor_repeat:\n    @ r0 = buf, r1 = n, r2 = key, r3 = klen — modify buf in place\n    \n    bx lr\n',
    djb2: 'djb2:\n    @ r0 = string — return hash in r0\n    \n    bx lr\n',
    adler32: 'adler32:\n    @ r0 = string — return checksum in r0\n    \n    bx lr\n',
    crc32: 'crc32:\n    @ r0 = string — return CRC-32 in r0\n    \n    bx lr\n'
  });

  Object.assign(ASM.solutions.arm, {
    caesar:
      'caesar:\n' +
      '    mov  r2, r1        @ shift\n' +
      '.ca_loop:\n' +
      '    ldrb r1, [r0]\n' +
      '    cmp  r1, #0\n' +
      '    beq  .ca_done\n' +
      '    cmp  r1, #0x61     @ \'a\'\n' +
      '    blt  .ca_upper\n' +
      '    cmp  r1, #0x7a     @ \'z\'\n' +
      '    bgt  .ca_next\n' +
      '    sub  r1, r1, #0x61\n' +
      '    add  r1, r1, r2\n' +
      '    cmp  r1, #26\n' +
      '    blt  .ca_lst\n' +
      '    sub  r1, r1, #26\n' +
      '.ca_lst:\n' +
      '    add  r1, r1, #0x61\n' +
      '    strb r1, [r0]\n' +
      '    b    .ca_next\n' +
      '.ca_upper:\n' +
      '    cmp  r1, #0x41     @ \'A\'\n' +
      '    blt  .ca_next\n' +
      '    cmp  r1, #0x5a     @ \'Z\'\n' +
      '    bgt  .ca_next\n' +
      '    sub  r1, r1, #0x41\n' +
      '    add  r1, r1, r2\n' +
      '    cmp  r1, #26\n' +
      '    blt  .ca_ust\n' +
      '    sub  r1, r1, #26\n' +
      '.ca_ust:\n' +
      '    add  r1, r1, #0x41\n' +
      '    strb r1, [r0]\n' +
      '.ca_next:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .ca_loop\n' +
      '.ca_done:\n' +
      '    bx   lr\n',
    rot13:
      'rot13:\n' +
      '.r13_loop:\n' +
      '    ldrb r1, [r0]\n' +
      '    cmp  r1, #0\n' +
      '    beq  .r13_done\n' +
      '    cmp  r1, #0x61\n' +
      '    blt  .r13_up\n' +
      '    cmp  r1, #0x7a\n' +
      '    bgt  .r13_next\n' +
      '    sub  r1, r1, #0x61\n' +
      '    add  r1, r1, #13\n' +
      '    cmp  r1, #26\n' +
      '    blt  .r13_ls\n' +
      '    sub  r1, r1, #26\n' +
      '.r13_ls:\n' +
      '    add  r1, r1, #0x61\n' +
      '    strb r1, [r0]\n' +
      '    b    .r13_next\n' +
      '.r13_up:\n' +
      '    cmp  r1, #0x41\n' +
      '    blt  .r13_next\n' +
      '    cmp  r1, #0x5a\n' +
      '    bgt  .r13_next\n' +
      '    sub  r1, r1, #0x41\n' +
      '    add  r1, r1, #13\n' +
      '    cmp  r1, #26\n' +
      '    blt  .r13_us\n' +
      '    sub  r1, r1, #26\n' +
      '.r13_us:\n' +
      '    add  r1, r1, #0x41\n' +
      '    strb r1, [r0]\n' +
      '.r13_next:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .r13_loop\n' +
      '.r13_done:\n' +
      '    bx   lr\n',
    subst:
      'subst:\n' +
      '.su_loop:\n' +
      '    ldrb r2, [r0]\n' +
      '    cmp  r2, #0\n' +
      '    beq  .su_done\n' +
      '    cmp  r2, #0x61\n' +
      '    blt  .su_next\n' +
      '    cmp  r2, #0x7a\n' +
      '    bgt  .su_next\n' +
      '    sub  r2, r2, #0x61\n' +
      '    ldrb r2, [r1, r2]  @ table[c-\'a\']\n' +
      '    strb r2, [r0]\n' +
      '.su_next:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .su_loop\n' +
      '.su_done:\n' +
      '    bx   lr\n',
    vigenere:
      'vigenere:\n' +
      '    mov  r2, #0        @ ki = 0\n' +
      '.vg_loop:\n' +
      '    ldrb r3, [r0]\n' +
      '    cmp  r3, #0\n' +
      '    beq  .vg_done\n' +
      '    ldrb r12, [r1, r2] @ key[ki]\n' +
      '    sub  r3, r3, #0x61\n' +
      '    sub  r12, r12, #0x61\n' +
      '    add  r3, r3, r12\n' +
      '    cmp  r3, #26\n' +
      '    blt  .vg_st\n' +
      '    sub  r3, r3, #26\n' +
      '.vg_st:\n' +
      '    add  r3, r3, #0x61\n' +
      '    strb r3, [r0]\n' +
      '    add  r2, r2, #1\n' +
      '    ldrb r12, [r1, r2]\n' +
      '    cmp  r12, #0\n' +
      '    bne  .vg_noreset\n' +
      '    mov  r2, #0        @ wrap key index\n' +
      '.vg_noreset:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .vg_loop\n' +
      '.vg_done:\n' +
      '    bx   lr\n',
    xor_repeat:
      'xor_repeat:\n' +
      '    mov  r12, #0       @ i = 0\n' +
      '    mov  r4, #0        @ ki = 0\n' +
      '.xr_loop:\n' +
      '    cmp  r12, r1\n' +
      '    bge  .xr_done\n' +
      '    ldrb r5, [r2, r4]  @ key[ki]\n' +
      '    ldrb r6, [r0, r12] @ buf[i]\n' +
      '    eor  r6, r6, r5\n' +
      '    strb r6, [r0, r12]\n' +
      '    add  r4, r4, #1\n' +
      '    cmp  r4, r3\n' +
      '    bne  .xr_noreset\n' +
      '    mov  r4, #0\n' +
      '.xr_noreset:\n' +
      '    add  r12, r12, #1\n' +
      '    b    .xr_loop\n' +
      '.xr_done:\n' +
      '    bx   lr\n',
    djb2:
      'djb2:\n' +
      '    movw r1, #5381     @ h = 5381\n' +
      '.dj_loop:\n' +
      '    ldrb r2, [r0]\n' +
      '    cmp  r2, #0\n' +
      '    beq  .dj_done\n' +
      '    lsl  r3, r1, #5    @ h << 5\n' +
      '    add  r3, r3, r1    @ + h  (h*33)\n' +
      '    add  r1, r3, r2    @ + byte\n' +
      '    add  r0, r0, #1\n' +
      '    b    .dj_loop\n' +
      '.dj_done:\n' +
      '    mov  r0, r1\n' +
      '    bx   lr\n',
    adler32:
      'adler32:\n' +
      '    mov  r1, #1        @ a = 1\n' +
      '    mov  r2, #0        @ b = 0\n' +
      '    movw r3, #0xFFF1   @ MOD = 65521\n' +
      '.ad_loop:\n' +
      '    ldrb r12, [r0]\n' +
      '    cmp  r12, #0\n' +
      '    beq  .ad_done\n' +
      '    add  r1, r1, r12   @ a += byte\n' +
      '    cmp  r1, r3\n' +
      '    blo  .ad_aok\n' +
      '    sub  r1, r1, r3\n' +
      '.ad_aok:\n' +
      '    add  r2, r2, r1    @ b += a\n' +
      '    cmp  r2, r3\n' +
      '    blo  .ad_bok\n' +
      '    sub  r2, r2, r3\n' +
      '.ad_bok:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .ad_loop\n' +
      '.ad_done:\n' +
      '    lsl  r2, r2, #16   @ b << 16\n' +
      '    orr  r0, r2, r1    @ (b<<16) | a\n' +
      '    bx   lr\n',
    crc32:
      'crc32:\n' +
      '    mvn  r1, #0        @ crc = 0xFFFFFFFF\n' +
      '    movw r2, #0x8320   @ poly = 0xEDB88320\n' +
      '    movt r2, #0xEDB8\n' +
      '.crc_byte:\n' +
      '    ldrb r3, [r0]\n' +
      '    cmp  r3, #0\n' +
      '    beq  .crc_done\n' +
      '    eor  r1, r1, r3    @ crc ^= byte\n' +
      '    mov  r12, #8\n' +
      '.crc_bit:\n' +
      '    and  r4, r1, #1\n' +
      '    cmp  r4, #0\n' +
      '    beq  .crc_sh\n' +
      '    lsr  r1, r1, #1\n' +
      '    eor  r1, r1, r2\n' +
      '    b    .crc_bn\n' +
      '.crc_sh:\n' +
      '    lsr  r1, r1, #1\n' +
      '.crc_bn:\n' +
      '    sub  r12, r12, #1\n' +
      '    cmp  r12, #0\n' +
      '    bne  .crc_bit\n' +
      '    add  r0, r0, #1\n' +
      '    b    .crc_byte\n' +
      '.crc_done:\n' +
      '    mvn  r0, r1        @ ~crc\n' +
      '    bx   lr\n'
  });

  // ---- advanced encoding / ciphers / PRNG (arm) ---------------------
  Object.assign(ASM.starters.arm, {
    hex_encode: 'hex_encode:\n    @ r0=in, r1=n, r2=out (2*n bytes)\n    \n    bx lr\n',
    base64_encode: 'base64_encode:\n    @ r0=in, r1=n, r2=out, r3=alphabet[64]\n    \n    bx lr\n',
    affine: 'affine:\n    @ r0=s, r1=a, r2=b — modify in place\n    \n    bx lr\n',
    tea: 'tea_encrypt:\n    @ r0=v[2], r1=key[4] — encrypt block in place\n    \n    bx lr\n',
    rc4: 'rc4:\n    @ r0=key, r1=klen, r2=buf, r3=n, [sp]=S[256] scratch\n    \n    bx lr\n',
    lcg: 'lcg:\n    @ r0=x — return next state in r0\n    \n    bx lr\n'
  });
  Object.assign(ASM.solutions.arm, {
    hex_encode:
      'hex_encode:\n' +
      '    mov  r3, #0        @ i = 0\n' +
      '.hx_loop:\n' +
      '    cmp  r3, r1\n' +
      '    bge  .hx_done\n' +
      '    ldrb r4, [r0, r3]  @ in[i]\n' +
      '    lsr  r5, r4, #4    @ hi nibble\n' +
      '    and  r4, r4, #0x0F @ lo nibble\n' +
      '    add  r6, r5, #0x30 @ \'0\' + hi\n' +
      '    cmp  r5, #10\n' +
      '    blo  .hx_hi\n' +
      '    add  r6, r6, #39   @ \'a\'-\'0\'-10 = 39\n' +
      '.hx_hi:\n' +
      '    strb r6, [r2, r3, lsl #1]    @ out[2*i]\n' +
      '    add  r6, r4, #0x30 @ \'0\' + lo\n' +
      '    cmp  r4, #10\n' +
      '    blo  .hx_lo\n' +
      '    add  r6, r6, #39\n' +
      '.hx_lo:\n' +
      '    lsl  r7, r3, #1\n' +
      '    add  r7, r7, #1    @ 2*i+1\n' +
      '    strb r6, [r2, r7]  @ out[2*i+1]\n' +
      '    add  r3, r3, #1\n' +
      '    b    .hx_loop\n' +
      '.hx_done:\n' +
      '    bx   lr\n',
    base64_encode:
      'base64_encode:\n' +
      '    mov  r4, #0        @ i (input)\n' +
      '    mov  r5, #0        @ o (output)\n' +
      '.b64_loop:\n' +
      '    cmp  r4, r1\n' +
      '    bge  .b64_done\n' +
      '    sub  r6, r1, r4    @ rem = n - i\n' +
      '    ldrb r7, [r0, r4]\n' +
      '    lsl  r7, r7, #16   @ v = b0 << 16\n' +
      '    cmp  r6, #2\n' +
      '    blt  .b64_emit\n' +
      '    add  r8, r4, #1\n' +
      '    ldrb r8, [r0, r8]\n' +
      '    lsl  r8, r8, #8\n' +
      '    orr  r7, r7, r8    @ |= b1 << 8\n' +
      '    cmp  r6, #3\n' +
      '    blt  .b64_emit\n' +
      '    add  r8, r4, #2\n' +
      '    ldrb r8, [r0, r8]\n' +
      '    orr  r7, r7, r8    @ |= b2\n' +
      '.b64_emit:\n' +
      '    lsr  r8, r7, #18\n' +
      '    and  r8, r8, #63\n' +
      '    ldrb r8, [r3, r8]  @ alphabet[(v>>18)&63]\n' +
      '    strb r8, [r2, r5]\n' +
      '    add  r5, r5, #1\n' +
      '    lsr  r8, r7, #12\n' +
      '    and  r8, r8, #63\n' +
      '    ldrb r8, [r3, r8]  @ alphabet[(v>>12)&63]\n' +
      '    strb r8, [r2, r5]\n' +
      '    add  r5, r5, #1\n' +
      '    cmp  r6, #2\n' +
      '    blt  .b64_c2pad\n' +
      '    lsr  r8, r7, #6\n' +
      '    and  r8, r8, #63\n' +
      '    ldrb r8, [r3, r8]  @ alphabet[(v>>6)&63]\n' +
      '    strb r8, [r2, r5]\n' +
      '    b    .b64_c3\n' +
      '.b64_c2pad:\n' +
      '    mov  r8, #0x3D     @ \'=\'\n' +
      '    strb r8, [r2, r5]\n' +
      '.b64_c3:\n' +
      '    add  r5, r5, #1\n' +
      '    cmp  r6, #3\n' +
      '    blt  .b64_c3pad\n' +
      '    and  r8, r7, #63\n' +
      '    ldrb r8, [r3, r8]  @ alphabet[v&63]\n' +
      '    strb r8, [r2, r5]\n' +
      '    b    .b64_adv\n' +
      '.b64_c3pad:\n' +
      '    mov  r8, #0x3D\n' +
      '    strb r8, [r2, r5]\n' +
      '.b64_adv:\n' +
      '    add  r5, r5, #1\n' +
      '    add  r4, r4, #3\n' +
      '    b    .b64_loop\n' +
      '.b64_done:\n' +
      '    bx   lr\n',
    affine:
      'affine:\n' +
      '.af_loop:\n' +
      '    ldrb r3, [r0]\n' +
      '    cmp  r3, #0\n' +
      '    beq  .af_done\n' +
      '    cmp  r3, #0x61     @ \'a\'\n' +
      '    blt  .af_next\n' +
      '    cmp  r3, #0x7a     @ \'z\'\n' +
      '    bgt  .af_next\n' +
      '    sub  r3, r3, #0x61 @ x = c - \'a\'\n' +
      '    mul  r3, r3, r1    @ a*x\n' +
      '    add  r3, r3, r2    @ + b\n' +
      '.af_mod:\n' +
      '    cmp  r3, #26\n' +
      '    blt  .af_modd\n' +
      '    sub  r3, r3, #26\n' +
      '    b    .af_mod\n' +
      '.af_modd:\n' +
      '    add  r3, r3, #0x61\n' +
      '    strb r3, [r0]\n' +
      '.af_next:\n' +
      '    add  r0, r0, #1\n' +
      '    b    .af_loop\n' +
      '.af_done:\n' +
      '    bx   lr\n',
    tea:
      'tea_encrypt:\n' +
      '    ldr  r2, [r0]      @ v0\n' +
      '    ldr  r3, [r0, #4]  @ v1\n' +
      '    mov  r4, #0        @ sum = 0\n' +
      '    mov  r5, #32       @ rounds\n' +
      '    movw r6, #0x79B9   @ delta = 0x9E3779B9\n' +
      '    movt r6, #0x9E37\n' +
      '.tea_round:\n' +
      '    add  r4, r4, r6    @ sum += delta\n' +
      '    lsl  r7, r3, #4\n' +
      '    ldr  r8, [r1]      @ k0\n' +
      '    add  r7, r7, r8    @ (v1<<4)+k0\n' +
      '    add  r8, r3, r4    @ v1+sum\n' +
      '    eor  r7, r7, r8\n' +
      '    lsr  r8, r3, #5\n' +
      '    ldr  r9, [r1, #4]  @ k1\n' +
      '    add  r8, r8, r9    @ (v1>>5)+k1\n' +
      '    eor  r7, r7, r8\n' +
      '    add  r2, r2, r7    @ v0 +=\n' +
      '    lsl  r7, r2, #4\n' +
      '    ldr  r8, [r1, #8]  @ k2\n' +
      '    add  r7, r7, r8    @ (v0<<4)+k2\n' +
      '    add  r8, r2, r4    @ v0+sum\n' +
      '    eor  r7, r7, r8\n' +
      '    lsr  r8, r2, #5\n' +
      '    ldr  r9, [r1, #12] @ k3\n' +
      '    add  r8, r8, r9    @ (v0>>5)+k3\n' +
      '    eor  r7, r7, r8\n' +
      '    add  r3, r3, r7    @ v1 +=\n' +
      '    sub  r5, r5, #1\n' +
      '    cmp  r5, #0\n' +
      '    bne  .tea_round\n' +
      '    str  r2, [r0]\n' +
      '    str  r3, [r0, #4]\n' +
      '    bx   lr\n',
    rc4:
      'rc4:\n' +
      '    ldr  r4, [sp]      @ S[256] scratch (5th arg)\n' +
      '    mov  r5, #0        @ i\n' +
      '.rc4_init:\n' +
      '    strb r5, [r4, r5]  @ S[i] = i\n' +
      '    add  r5, r5, #1\n' +
      '    cmp  r5, #256\n' +
      '    blo  .rc4_init\n' +
      '    mov  r5, #0        @ i\n' +
      '    mov  r6, #0        @ j\n' +
      '    mov  r7, #0        @ ki\n' +
      '.rc4_ksa:\n' +
      '    ldrb r8, [r4, r5]  @ S[i]\n' +
      '    add  r6, r6, r8\n' +
      '    ldrb r9, [r0, r7]  @ key[ki]\n' +
      '    add  r6, r6, r9\n' +
      '    and  r6, r6, #255  @ j &= 255\n' +
      '    ldrb r9, [r4, r6]  @ S[j]\n' +
      '    strb r9, [r4, r5]  @ S[i] = S[j]\n' +
      '    strb r8, [r4, r6]  @ S[j] = old S[i]\n' +
      '    add  r7, r7, #1\n' +
      '    cmp  r7, r1\n' +
      '    bne  .rc4_kski\n' +
      '    mov  r7, #0        @ ki wraps at klen\n' +
      '.rc4_kski:\n' +
      '    add  r5, r5, #1\n' +
      '    cmp  r5, #256\n' +
      '    blo  .rc4_ksa\n' +
      '    mov  r5, #0        @ i\n' +
      '    mov  r6, #0        @ j\n' +
      '    mov  r7, #0        @ k (buf index)\n' +
      '.rc4_prga:\n' +
      '    cmp  r7, r3\n' +
      '    bge  .rc4_done\n' +
      '    add  r5, r5, #1\n' +
      '    and  r5, r5, #255  @ i = (i+1)&255\n' +
      '    ldrb r8, [r4, r5]  @ S[i]\n' +
      '    add  r6, r6, r8\n' +
      '    and  r6, r6, #255  @ j = (j+S[i])&255\n' +
      '    ldrb r9, [r4, r6]  @ S[j]\n' +
      '    strb r9, [r4, r5]  @ swap S[i],S[j]\n' +
      '    strb r8, [r4, r6]\n' +
      '    add  r8, r8, r9    @ S[i]+S[j]\n' +
      '    and  r8, r8, #255\n' +
      '    ldrb r8, [r4, r8]  @ keystream byte\n' +
      '    ldrb r9, [r2, r7]  @ buf[k]\n' +
      '    eor  r9, r9, r8\n' +
      '    strb r9, [r2, r7]\n' +
      '    add  r7, r7, #1\n' +
      '    b    .rc4_prga\n' +
      '.rc4_done:\n' +
      '    bx   lr\n',
    lcg:
      'lcg:\n' +
      '    movw r1, #0x660D   @ 1664525 = 0x0019660D\n' +
      '    movt r1, #0x0019\n' +
      '    mul  r0, r0, r1    @ x * 1664525\n' +
      '    movw r1, #0xF35F   @ 1013904223 = 0x3C6EF35F\n' +
      '    movt r1, #0x3C6E\n' +
      '    add  r0, r0, r1    @ + 1013904223\n' +
      '    bx   lr\n'
  });
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
