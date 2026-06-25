/*
 * learn-asm — MIPS32 starter skeletons + reference solutions.
 * ABI: O32. Integer args: $a0,$a1,$a2,$a3. Return: $v0. Return via: jr $ra.
 * NOTE: branch delay slots are NOT modeled (teaching simplification).
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  ASM.starters = ASM.starters || {}; ASM.solutions = ASM.solutions || {};

  ASM.starters.mips = {
    add: 'add:\n    # args: $a0 = a, $a1 = b   |   return in $v0\n    \n    jr $ra\n',
    max2: 'max2:\n    # args: $a0 = a, $a1 = b   |   return in $v0\n    \n    jr $ra\n',
    abs_val: 'abs_val:\n    # arg: $a0 = a   |   return in $v0\n    \n    jr $ra\n',
    is_even: 'is_even:\n    # arg: $a0 = a   |   return 1/0 in $v0\n    \n    jr $ra\n',
    square: 'square:\n    # arg: $a0 = a   |   return in $v0\n    \n    jr $ra\n',
    factorial: 'factorial:\n    # arg: $a0 = n   |   return n! in $v0\n    \n    jr $ra\n',
    count_bits: 'count_bits:\n    # arg: $a0 = x   |   return popcount in $v0\n    \n    jr $ra\n',
    gcd: 'gcd:\n    # args: $a0 = a, $a1 = b   |   return gcd in $v0\n    \n    jr $ra\n',
    array_sum: 'array_sum:\n    # args: $a0 = pointer, $a1 = n   |   return sum in $v0\n    # element i is at offset i*4\n    \n    jr $ra\n',
    strlen_: 'strlen_:\n    # arg: $a0 = pointer to string   |   return length in $v0\n    # load a byte with: lbu $t0, 0($a0)\n    \n    jr $ra\n'
  };

  ASM.solutions.mips = {
    add:
      'add:\n' +
      '    addu $v0, $a0, $a1\n' +
      '    jr $ra\n',
    max2:
      'max2:\n' +
      '    move $v0, $a0       # v0 = a\n' +
      '    slt  $t0, $a0, $a1  # t0 = a < b\n' +
      '    beq  $t0, $0, .done # if !(a<b) keep a\n' +
      '    move $v0, $a1       # else v0 = b\n' +
      '.done:\n' +
      '    jr $ra\n',
    abs_val:
      'abs_val:\n' +
      '    move $v0, $a0\n' +
      '    sra  $t0, $a0, 31   # t0 = (a<0)? -1 : 0\n' +
      '    xor  $v0, $v0, $t0  # flip bits if negative\n' +
      '    subu $v0, $v0, $t0  # add 1 if negative\n' +
      '    jr $ra\n',
    is_even:
      'is_even:\n' +
      '    andi $v0, $a0, 1    # 1 if odd, 0 if even\n' +
      '    xori $v0, $v0, 1    # flip -> 1 if even\n' +
      '    jr $ra\n',
    square:
      'square:\n' +
      '    mul  $v0, $a0, $a0\n' +
      '    jr $ra\n',
    factorial:
      'factorial:\n' +
      '    li   $v0, 1         # result\n' +
      '    move $t0, $a0       # counter = n\n' +
      '.loop:\n' +
      '    beq  $t0, $0, .done\n' +
      '    mul  $v0, $v0, $t0\n' +
      '    addiu $t0, $t0, -1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    count_bits:
      'count_bits:\n' +
      '    li   $v0, 0        # count = 0\n' +
      '    move $t0, $a0      # x\n' +
      '.loop:\n' +
      '    beq  $t0, $0, .done\n' +
      '    andi $t1, $t0, 1\n' +
      '    addu $v0, $v0, $t1\n' +
      '    srl  $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    gcd:
      'gcd:\n' +
      '    move $t0, $a0      # a\n' +
      '    move $t1, $a1      # b\n' +
      '.loop:\n' +
      '    beq  $t1, $0, .done\n' +
      '    div  $t0, $t1      # lo=a/b hi=a%b\n' +
      '    mfhi $t2          # t2 = a % b\n' +
      '    move $t0, $t1     # a = b\n' +
      '    move $t1, $t2     # b = a % b\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    move $v0, $t0\n' +
      '    jr $ra\n',
    array_sum:
      'array_sum:\n' +
      '    li   $v0, 0       # sum = 0\n' +
      '    li   $t0, 0       # i = 0\n' +
      '    move $t1, $a0     # ptr\n' +
      '.loop:\n' +
      '    slt  $t2, $t0, $a1\n' +
      '    beq  $t2, $0, .done\n' +
      '    lw   $t3, 0($t1)\n' +
      '    addu $v0, $v0, $t3\n' +
      '    addiu $t1, $t1, 4\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    strlen_:
      'strlen_:\n' +
      '    li   $v0, 0       # length = 0\n' +
      '    move $t0, $a0     # ptr\n' +
      '.loop:\n' +
      '    lbu  $t1, 0($t0)\n' +
      '    beq  $t1, $0, .done\n' +
      '    addiu $v0, $v0, 1\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n'
  };

  // ---- newer exercises ----------------------------------------------
  Object.assign(ASM.starters.mips, {
    negate: 'negate:\n    # arg: $a0 = a   |   return in $v0\n    \n    jr $ra\n',
    min2: 'min2:\n    # args: $a0 = a, $a1 = b   |   return in $v0\n    \n    jr $ra\n',
    clamp: 'clamp:\n    # args: $a0 = x, $a1 = lo, $a2 = hi   |   return in $v0\n    \n    jr $ra\n',
    is_power_of_two: 'is_power_of_two:\n    # arg: $a0 = x   |   return 1/0 in $v0\n    \n    jr $ra\n',
    reverse_bits: 'reverse_bits:\n    # arg: $a0 = x   |   return reversed bits in $v0\n    \n    jr $ra\n',
    fib: 'fib:\n    # arg: $a0 = n   |   return fib(n) in $v0\n    \n    jr $ra\n',
    power: 'power:\n    # args: $a0 = base, $a1 = exp   |   return in $v0\n    \n    jr $ra\n',
    array_max: 'array_max:\n    # args: $a0 = pointer, $a1 = n   |   return max in $v0\n    # element i is at offset i*4\n    \n    jr $ra\n',
    to_upper: 'to_upper:\n    # arg: $a0 = pointer to string (modify in place)\n    # load with lbu, store with sb\n    \n    jr $ra\n',
    strcmp_: 'strcmp_:\n    # args: $a0 = a, $a1 = b   |   return byte difference in $v0\n    \n    jr $ra\n',
    otp_xor: 'otp_xor:\n    # args: $a0 = buf, $a1 = n, $a2 = key (modify buf in place)\n    \n    jr $ra\n',
    fnv1a: 'fnv1a:\n    # arg: $a0 = pointer to string   |   return hash in $v0\n    # seed 0x811C9DC5, prime 0x01000193\n    \n    jr $ra\n'
  });

  Object.assign(ASM.solutions.mips, {
    negate:
      'negate:\n' +
      '    subu $v0, $0, $a0\n' +
      '    jr $ra\n',
    min2:
      'min2:\n' +
      '    move $v0, $a0       # v0 = a\n' +
      '    slt  $t0, $a1, $a0  # t0 = b < a\n' +
      '    beq  $t0, $0, .done # if !(b<a) keep a\n' +
      '    move $v0, $a1       # else v0 = b\n' +
      '.done:\n' +
      '    jr $ra\n',
    clamp:
      'clamp:\n' +
      '    move $v0, $a0       # v0 = x\n' +
      '    slt  $t0, $v0, $a1  # x < lo ?\n' +
      '    beq  $t0, $0, .hi\n' +
      '    move $v0, $a1       # clamp to lo\n' +
      '.hi:\n' +
      '    slt  $t0, $a2, $v0  # hi < x ?\n' +
      '    beq  $t0, $0, .done\n' +
      '    move $v0, $a2       # clamp to hi\n' +
      '.done:\n' +
      '    jr $ra\n',
    is_power_of_two:
      'is_power_of_two:\n' +
      '    li   $v0, 0\n' +
      '    beq  $a0, $0, .done # 0 is not a power of two\n' +
      '    addiu $t0, $a0, -1  # x - 1\n' +
      '    and  $t0, $t0, $a0  # x & (x-1)\n' +
      '    bne  $t0, $0, .done # nonzero -> not a power of two\n' +
      '    li   $v0, 1\n' +
      '.done:\n' +
      '    jr $ra\n',
    reverse_bits:
      'reverse_bits:\n' +
      '    li   $v0, 0        # r = 0\n' +
      '    move $t0, $a0      # x\n' +
      '    li   $t1, 32       # counter\n' +
      '.loop:\n' +
      '    beq  $t1, $0, .done\n' +
      '    sll  $v0, $v0, 1   # r <<= 1\n' +
      '    andi $t2, $t0, 1   # x & 1\n' +
      '    or   $v0, $v0, $t2 # r |= (x & 1)\n' +
      '    srl  $t0, $t0, 1   # x >>= 1 (logical)\n' +
      '    addiu $t1, $t1, -1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    fib:
      'fib:\n' +
      '    li   $t0, 0        # a = 0\n' +
      '    li   $t1, 1        # b = 1\n' +
      '    move $t3, $a0      # counter = n\n' +
      '.loop:\n' +
      '    blez $t3, .done\n' +
      '    addu $t2, $t0, $t1 # t = a + b\n' +
      '    move $t0, $t1      # a = b\n' +
      '    move $t1, $t2      # b = t\n' +
      '    addiu $t3, $t3, -1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    move $v0, $t0\n' +
      '    jr $ra\n',
    power:
      'power:\n' +
      '    li   $v0, 1        # r = 1\n' +
      '    move $t0, $a1      # counter = exp\n' +
      '.loop:\n' +
      '    blez $t0, .done\n' +
      '    mul  $v0, $v0, $a0 # r *= base\n' +
      '    addiu $t0, $t0, -1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    array_max:
      'array_max:\n' +
      '    lw   $v0, 0($a0)   # m = a[0]\n' +
      '    li   $t0, 1        # i = 1\n' +
      '    addiu $t1, $a0, 4  # ptr = &a[1]\n' +
      '.loop:\n' +
      '    slt  $t2, $t0, $a1\n' +
      '    beq  $t2, $0, .done\n' +
      '    lw   $t3, 0($t1)\n' +
      '    slt  $t4, $v0, $t3 # m < a[i] ?\n' +
      '    beq  $t4, $0, .next\n' +
      '    move $v0, $t3      # keep larger\n' +
      '.next:\n' +
      '    addiu $t1, $t1, 4\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    to_upper:
      'to_upper:\n' +
      '    move $t0, $a0      # p = s\n' +
      '.loop:\n' +
      '    lbu  $t1, 0($t0)\n' +
      '    beq  $t1, $0, .done\n' +
      '    slti $t2, $t1, 0x61 # c < \'a\' ?\n' +
      '    bne  $t2, $0, .next\n' +
      '    slti $t2, $t1, 0x7b # c < \'z\'+1 ?\n' +
      '    beq  $t2, $0, .next\n' +
      '    addiu $t1, $t1, -0x20 # to uppercase\n' +
      '    sb   $t1, 0($t0)\n' +
      '.next:\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    strcmp_:
      'strcmp_:\n' +
      '    move $t0, $a0      # pa\n' +
      '    move $t1, $a1      # pb\n' +
      '.loop:\n' +
      '    lbu  $t2, 0($t0)\n' +
      '    lbu  $t3, 0($t1)\n' +
      '    bne  $t2, $t3, .diff\n' +
      '    beq  $t2, $0, .diff # equal & NUL -> diff is 0\n' +
      '    addiu $t0, $t0, 1\n' +
      '    addiu $t1, $t1, 1\n' +
      '    j    .loop\n' +
      '.diff:\n' +
      '    subu $v0, $t2, $t3 # (unsigned)*a - (unsigned)*b\n' +
      '    jr $ra\n',
    otp_xor:
      'otp_xor:\n' +
      '    li   $t0, 0        # i = 0\n' +
      '    move $t4, $a0      # ptr\n' +
      '    andi $t5, $a2, 0xff # key & 0xff\n' +
      '.loop:\n' +
      '    slt  $t1, $t0, $a1\n' +
      '    beq  $t1, $0, .done\n' +
      '    lbu  $t2, 0($t4)\n' +
      '    xor  $t2, $t2, $t5 # ^ key\n' +
      '    sb   $t2, 0($t4)\n' +
      '    addiu $t4, $t4, 1\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n',
    fnv1a:
      'fnv1a:\n' +
      '    lui  $v0, 0x811C   # h = 0x811C9DC5\n' +
      '    ori  $v0, $v0, 0x9DC5\n' +
      '    lui  $t1, 0x0100   # prime = 0x01000193\n' +
      '    ori  $t1, $t1, 0x0193\n' +
      '    move $t0, $a0      # ptr\n' +
      '.loop:\n' +
      '    lbu  $t2, 0($t0)\n' +
      '    beq  $t2, $0, .done\n' +
      '    xor  $v0, $v0, $t2 # h ^= byte\n' +
      '    mul  $v0, $v0, $t1 # h *= prime (low 32 bits)\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    .loop\n' +
      '.done:\n' +
      '    jr $ra\n'
  });

  Object.assign(ASM.starters.mips, {
    caesar: 'caesar:\n    # args: $a0 = string, $a1 = shift (0..25)   |   modify in place\n    \n    jr $ra\n',
    rot13: 'rot13:\n    # arg: $a0 = string   |   modify in place\n    \n    jr $ra\n',
    subst: 'subst:\n    # args: $a0 = string, $a1 = 26-byte table for a..z   |   modify in place\n    \n    jr $ra\n',
    vigenere: 'vigenere:\n    # args: $a0 = string (a..z), $a1 = key (a..z, repeats)   |   modify in place\n    \n    jr $ra\n',
    xor_repeat: 'xor_repeat:\n    # args: $a0 = buf, $a1 = n, $a2 = key, $a3 = klen   |   modify buf in place\n    \n    jr $ra\n',
    djb2: 'djb2:\n    # arg: $a0 = string   |   return hash in $v0\n    \n    jr $ra\n',
    adler32: 'adler32:\n    # arg: $a0 = string   |   return checksum in $v0\n    \n    jr $ra\n',
    crc32: 'crc32:\n    # arg: $a0 = string   |   return CRC-32 in $v0\n    \n    jr $ra\n'
  });

  Object.assign(ASM.solutions.mips, {
    caesar:
      'caesar:\n' +
      '    move $t4, $a0       # ptr\n' +
      '    andi $t5, $a1, 0xff # shift\n' +
      'caesar_loop:\n' +
      '    lbu  $t0, 0($t4)\n' +
      '    beq  $t0, $0, caesar_done\n' +
      '    slti $t1, $t0, 0x61      # < \'a\' ?\n' +
      '    bne  $t1, $0, caesar_upper\n' +
      '    slti $t1, $t0, 0x7b      # <= \'z\' ?\n' +
      '    beq  $t1, $0, caesar_next\n' +
      '    addiu $t0, $t0, -0x61\n' +
      '    addu $t0, $t0, $t5\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, caesar_lst\n' +
      '    addiu $t0, $t0, -26\n' +
      'caesar_lst:\n' +
      '    addiu $t0, $t0, 0x61\n' +
      '    sb   $t0, 0($t4)\n' +
      '    j    caesar_next\n' +
      'caesar_upper:\n' +
      '    slti $t1, $t0, 0x41      # < \'A\' ?\n' +
      '    bne  $t1, $0, caesar_next\n' +
      '    slti $t1, $t0, 0x5b      # <= \'Z\' ?\n' +
      '    beq  $t1, $0, caesar_next\n' +
      '    addiu $t0, $t0, -0x41\n' +
      '    addu $t0, $t0, $t5\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, caesar_ust\n' +
      '    addiu $t0, $t0, -26\n' +
      'caesar_ust:\n' +
      '    addiu $t0, $t0, 0x41\n' +
      '    sb   $t0, 0($t4)\n' +
      'caesar_next:\n' +
      '    addiu $t4, $t4, 1\n' +
      '    j    caesar_loop\n' +
      'caesar_done:\n' +
      '    jr $ra\n',
    rot13:
      'rot13:\n' +
      '    move $t4, $a0       # ptr\n' +
      '    ori  $t5, $0, 13    # shift = 13\n' +
      'rot13_loop:\n' +
      '    lbu  $t0, 0($t4)\n' +
      '    beq  $t0, $0, rot13_done\n' +
      '    slti $t1, $t0, 0x61\n' +
      '    bne  $t1, $0, rot13_upper\n' +
      '    slti $t1, $t0, 0x7b\n' +
      '    beq  $t1, $0, rot13_next\n' +
      '    addiu $t0, $t0, -0x61\n' +
      '    addu $t0, $t0, $t5\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, rot13_lst\n' +
      '    addiu $t0, $t0, -26\n' +
      'rot13_lst:\n' +
      '    addiu $t0, $t0, 0x61\n' +
      '    sb   $t0, 0($t4)\n' +
      '    j    rot13_next\n' +
      'rot13_upper:\n' +
      '    slti $t1, $t0, 0x41\n' +
      '    bne  $t1, $0, rot13_next\n' +
      '    slti $t1, $t0, 0x5b\n' +
      '    beq  $t1, $0, rot13_next\n' +
      '    addiu $t0, $t0, -0x41\n' +
      '    addu $t0, $t0, $t5\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, rot13_ust\n' +
      '    addiu $t0, $t0, -26\n' +
      'rot13_ust:\n' +
      '    addiu $t0, $t0, 0x41\n' +
      '    sb   $t0, 0($t4)\n' +
      'rot13_next:\n' +
      '    addiu $t4, $t4, 1\n' +
      '    j    rot13_loop\n' +
      'rot13_done:\n' +
      '    jr $ra\n',
    subst:
      'subst:\n' +
      '    move $t4, $a0       # ptr\n' +
      'subst_loop:\n' +
      '    lbu  $t0, 0($t4)\n' +
      '    beq  $t0, $0, subst_done\n' +
      '    slti $t1, $t0, 0x61\n' +
      '    bne  $t1, $0, subst_next\n' +
      '    slti $t1, $t0, 0x7b\n' +
      '    beq  $t1, $0, subst_next\n' +
      '    addiu $t2, $t0, -0x61      # c - \'a\'\n' +
      '    addu $t3, $a1, $t2         # &table[c-\'a\']\n' +
      '    lbu  $t0, 0($t3)\n' +
      '    sb   $t0, 0($t4)\n' +
      'subst_next:\n' +
      '    addiu $t4, $t4, 1\n' +
      '    j    subst_loop\n' +
      'subst_done:\n' +
      '    jr $ra\n',
    vigenere:
      'vigenere:\n' +
      '    move $t4, $a0       # ptr\n' +
      '    li   $t6, 0         # ki = 0\n' +
      'vigenere_loop:\n' +
      '    lbu  $t0, 0($t4)\n' +
      '    beq  $t0, $0, vigenere_done\n' +
      '    addu $t3, $a1, $t6         # &key[ki]\n' +
      '    lbu  $t2, 0($t3)           # key[ki]\n' +
      '    addiu $t0, $t0, -0x61\n' +
      '    addiu $t2, $t2, -0x61\n' +
      '    addu $t0, $t0, $t2\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, vigenere_st\n' +
      '    addiu $t0, $t0, -26\n' +
      'vigenere_st:\n' +
      '    addiu $t0, $t0, 0x61\n' +
      '    sb   $t0, 0($t4)\n' +
      '    addiu $t6, $t6, 1         # ki++\n' +
      '    addu $t3, $a1, $t6\n' +
      '    lbu  $t2, 0($t3)\n' +
      '    bne  $t2, $0, vigenere_nr\n' +
      '    li   $t6, 0              # wrap key index\n' +
      'vigenere_nr:\n' +
      '    addiu $t4, $t4, 1\n' +
      '    j    vigenere_loop\n' +
      'vigenere_done:\n' +
      '    jr $ra\n',
    xor_repeat:
      'xor_repeat:\n' +
      '    li   $t0, 0        # i = 0\n' +
      '    li   $t6, 0        # ki = 0\n' +
      'xor_repeat_loop:\n' +
      '    slt  $t1, $t0, $a1\n' +
      '    beq  $t1, $0, xor_repeat_done\n' +
      '    addu $t3, $a2, $t6        # &key[ki]\n' +
      '    lbu  $t2, 0($t3)\n' +
      '    addu $t4, $a0, $t0        # &buf[i]\n' +
      '    lbu  $t5, 0($t4)\n' +
      '    xor  $t5, $t5, $t2\n' +
      '    sb   $t5, 0($t4)\n' +
      '    addiu $t6, $t6, 1         # ki++\n' +
      '    bne  $t6, $a3, xor_repeat_nr\n' +
      '    li   $t6, 0\n' +
      'xor_repeat_nr:\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    xor_repeat_loop\n' +
      'xor_repeat_done:\n' +
      '    jr $ra\n',
    djb2:
      'djb2:\n' +
      '    li   $v0, 5381     # h = 5381\n' +
      '    move $t0, $a0      # ptr\n' +
      'djb2_loop:\n' +
      '    lbu  $t2, 0($t0)\n' +
      '    beq  $t2, $0, djb2_done\n' +
      '    sll  $t3, $v0, 5   # h << 5\n' +
      '    addu $t3, $t3, $v0 # (h<<5)+h\n' +
      '    addu $v0, $t3, $t2 # + byte\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    djb2_loop\n' +
      'djb2_done:\n' +
      '    jr $ra\n',
    adler32:
      'adler32:\n' +
      '    li   $v0, 1        # a = 1\n' +
      '    li   $t3, 0        # b = 0\n' +
      '    move $t0, $a0      # ptr\n' +
      '    ori  $t6, $0, 0xFFF1  # MOD = 65521\n' +
      'adler32_loop:\n' +
      '    lbu  $t2, 0($t0)\n' +
      '    beq  $t2, $0, adler32_done\n' +
      '    addu $v0, $v0, $t2        # a += byte\n' +
      '    sltu $t1, $v0, $t6        # a < MOD ?\n' +
      '    bne  $t1, $0, adler32_aok\n' +
      '    subu $v0, $v0, $t6\n' +
      'adler32_aok:\n' +
      '    addu $t3, $t3, $v0        # b += a\n' +
      '    sltu $t1, $t3, $t6        # b < MOD ?\n' +
      '    bne  $t1, $0, adler32_bok\n' +
      '    subu $t3, $t3, $t6\n' +
      'adler32_bok:\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    adler32_loop\n' +
      'adler32_done:\n' +
      '    sll  $t3, $t3, 16        # b << 16\n' +
      '    or   $v0, $v0, $t3       # (b<<16) | a\n' +
      '    jr $ra\n',
    crc32:
      'crc32:\n' +
      '    li   $v0, -1       # crc = 0xFFFFFFFF\n' +
      '    move $t0, $a0      # ptr\n' +
      '    lui  $t6, 0xEDB8   # poly = 0xEDB88320\n' +
      '    ori  $t6, $t6, 0x8320\n' +
      'crc32_byte:\n' +
      '    lbu  $t2, 0($t0)\n' +
      '    beq  $t2, $0, crc32_done\n' +
      '    xor  $v0, $v0, $t2       # crc ^= byte\n' +
      '    ori  $t3, $0, 8          # k = 8\n' +
      'crc32_bit:\n' +
      '    andi $t1, $v0, 1\n' +
      '    beq  $t1, $0, crc32_sh\n' +
      '    srl  $v0, $v0, 1\n' +
      '    xor  $v0, $v0, $t6\n' +
      '    j    crc32_bn\n' +
      'crc32_sh:\n' +
      '    srl  $v0, $v0, 1\n' +
      'crc32_bn:\n' +
      '    addiu $t3, $t3, -1\n' +
      '    bne  $t3, $0, crc32_bit\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    crc32_byte\n' +
      'crc32_done:\n' +
      '    nor  $v0, $v0, $0        # ~crc\n' +
      '    jr $ra\n'
  });

  // ---- advanced encoding / block & stream ciphers / number theory ----
  Object.assign(ASM.starters.mips, {
    hex_encode: 'hex_encode:\n    # args: $a0 = in, $a1 = n, $a2 = out (2*n bytes)\n    \n    jr $ra\n',
    base64_encode: 'base64_encode:\n    # args: $a0 = in, $a1 = n, $a2 = out, $a3 = alphabet[64]\n    \n    jr $ra\n',
    affine: 'affine:\n    # args: $a0 = s, $a1 = a, $a2 = b   |   modify in place\n    \n    jr $ra\n',
    tea: 'tea_encrypt:\n    # args: $a0 = v[2], $a1 = key[4]   |   encrypt block in place\n    \n    jr $ra\n',
    rc4: 'rc4:\n    # args: $a0 = key, $a1 = klen, $a2 = buf, $a3 = n, 0($sp) = S[256]\n    \n    jr $ra\n',
    lcg: 'lcg:\n    # arg: $a0 = x   |   return next state in $v0\n    \n    jr $ra\n'
  });

  Object.assign(ASM.solutions.mips, {
    hex_encode:
      'hex_encode:\n' +
      '    li   $t0, 0        # i = 0\n' +
      'hex_loop:\n' +
      '    slt  $t1, $t0, $a1\n' +
      '    beq  $t1, $0, hex_done\n' +
      '    addu $t2, $a0, $t0       # &in[i]\n' +
      '    lbu  $t2, 0($t2)         # byte\n' +
      '    srl  $t3, $t2, 4         # hi nibble\n' +
      '    andi $t3, $t3, 0xF\n' +
      '    andi $t4, $t2, 0xF       # lo nibble\n' +
      '    sll  $t5, $t0, 1         # 2*i\n' +
      '    addu $t5, $a2, $t5       # &out[2*i]\n' +
      '    # high digit\n' +
      '    addiu $t6, $t3, 0x30\n' +
      '    slti $t7, $t3, 10\n' +
      '    bne  $t7, $0, hex_histore\n' +
      '    addiu $t6, $t3, 87       # \'a\'-10\n' +
      'hex_histore:\n' +
      '    sb   $t6, 0($t5)\n' +
      '    # low digit\n' +
      '    addiu $t6, $t4, 0x30\n' +
      '    slti $t7, $t4, 10\n' +
      '    bne  $t7, $0, hex_lostore\n' +
      '    addiu $t6, $t4, 87\n' +
      'hex_lostore:\n' +
      '    sb   $t6, 1($t5)\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    hex_loop\n' +
      'hex_done:\n' +
      '    jr $ra\n',
    base64_encode:
      'base64_encode:\n' +
      '    li   $t0, 0        # i (input index)\n' +
      '    li   $t1, 0        # o (output index)\n' +
      'b64_loop:\n' +
      '    slt  $t2, $t0, $a1\n' +
      '    beq  $t2, $0, b64_done\n' +
      '    subu $t3, $a1, $t0       # rem = n - i\n' +
      '    addu $t4, $a0, $t0       # &in[i]\n' +
      '    lbu  $t5, 0($t4)\n' +
      '    sll  $t5, $t5, 16        # v = b0 << 16\n' +
      '    slti $t6, $t3, 2         # rem < 2 ?\n' +
      '    bne  $t6, $0, b64_emit\n' +
      '    lbu  $t6, 1($t4)\n' +
      '    sll  $t6, $t6, 8\n' +
      '    or   $t5, $t5, $t6       # v |= b1 << 8\n' +
      '    slti $t6, $t3, 3         # rem < 3 ?\n' +
      '    bne  $t6, $0, b64_emit\n' +
      '    lbu  $t6, 2($t4)\n' +
      '    or   $t5, $t5, $t6       # v |= b2\n' +
      'b64_emit:\n' +
      '    addu $t7, $a2, $t1       # &out[o]\n' +
      '    # char 0\n' +
      '    srl  $t6, $t5, 18\n' +
      '    andi $t6, $t6, 63\n' +
      '    addu $t6, $a3, $t6\n' +
      '    lbu  $t6, 0($t6)\n' +
      '    sb   $t6, 0($t7)\n' +
      '    # char 1\n' +
      '    srl  $t6, $t5, 12\n' +
      '    andi $t6, $t6, 63\n' +
      '    addu $t6, $a3, $t6\n' +
      '    lbu  $t6, 0($t6)\n' +
      '    sb   $t6, 1($t7)\n' +
      '    # char 2\n' +
      '    slti $t6, $t3, 2         # rem < 2 -> pad\n' +
      '    bne  $t6, $0, b64_c2pad\n' +
      '    srl  $t6, $t5, 6\n' +
      '    andi $t6, $t6, 63\n' +
      '    addu $t6, $a3, $t6\n' +
      '    lbu  $t6, 0($t6)\n' +
      '    sb   $t6, 2($t7)\n' +
      '    j    b64_c3\n' +
      'b64_c2pad:\n' +
      '    li   $t6, 0x3D           # \'=\'\n' +
      '    sb   $t6, 2($t7)\n' +
      'b64_c3:\n' +
      '    slti $t6, $t3, 3         # rem < 3 -> pad\n' +
      '    bne  $t6, $0, b64_c3pad\n' +
      '    andi $t6, $t5, 63\n' +
      '    addu $t6, $a3, $t6\n' +
      '    lbu  $t6, 0($t6)\n' +
      '    sb   $t6, 3($t7)\n' +
      '    j    b64_adv\n' +
      'b64_c3pad:\n' +
      '    li   $t6, 0x3D\n' +
      '    sb   $t6, 3($t7)\n' +
      'b64_adv:\n' +
      '    addiu $t0, $t0, 3\n' +
      '    addiu $t1, $t1, 4\n' +
      '    j    b64_loop\n' +
      'b64_done:\n' +
      '    jr $ra\n',
    affine:
      'affine:\n' +
      '    move $t4, $a0      # ptr\n' +
      'affine_loop:\n' +
      '    lbu  $t0, 0($t4)\n' +
      '    beq  $t0, $0, affine_done\n' +
      '    slti $t1, $t0, 0x61      # < \'a\' ?\n' +
      '    bne  $t1, $0, affine_next\n' +
      '    slti $t1, $t0, 0x7b      # <= \'z\' ?\n' +
      '    beq  $t1, $0, affine_next\n' +
      '    addiu $t0, $t0, -0x61    # x = c - \'a\'\n' +
      '    mul  $t0, $t0, $a1       # a*x\n' +
      '    addu $t0, $t0, $a2       # + b\n' +
      'affine_mod:\n' +
      '    slti $t1, $t0, 26\n' +
      '    bne  $t1, $0, affine_modd\n' +
      '    addiu $t0, $t0, -26\n' +
      '    j    affine_mod\n' +
      'affine_modd:\n' +
      '    addiu $t0, $t0, 0x61\n' +
      '    sb   $t0, 0($t4)\n' +
      'affine_next:\n' +
      '    addiu $t4, $t4, 1\n' +
      '    j    affine_loop\n' +
      'affine_done:\n' +
      '    jr $ra\n',
    tea:
      'tea_encrypt:\n' +
      '    lw   $t0, 0($a0)        # v0\n' +
      '    lw   $t1, 4($a0)        # v1\n' +
      '    li   $t2, 0             # sum = 0\n' +
      '    lui  $t3, 0x9E37        # delta = 0x9E3779B9\n' +
      '    ori  $t3, $t3, 0x79B9\n' +
      '    li   $t4, 32            # rounds\n' +
      'tea_round:\n' +
      '    addu $t2, $t2, $t3      # sum += delta\n' +
      '    # v0 += ((v1<<4)+k0) ^ (v1+sum) ^ ((v1>>5)+k1)\n' +
      '    sll  $t5, $t1, 4\n' +
      '    lw   $t7, 0($a1)        # k0\n' +
      '    addu $t5, $t5, $t7\n' +
      '    addu $t6, $t1, $t2\n' +
      '    xor  $t5, $t5, $t6\n' +
      '    srl  $t6, $t1, 5\n' +
      '    lw   $t7, 4($a1)        # k1\n' +
      '    addu $t6, $t6, $t7\n' +
      '    xor  $t5, $t5, $t6\n' +
      '    addu $t0, $t0, $t5\n' +
      '    # v1 += ((v0<<4)+k2) ^ (v0+sum) ^ ((v0>>5)+k3)\n' +
      '    sll  $t5, $t0, 4\n' +
      '    lw   $t7, 8($a1)        # k2\n' +
      '    addu $t5, $t5, $t7\n' +
      '    addu $t6, $t0, $t2\n' +
      '    xor  $t5, $t5, $t6\n' +
      '    srl  $t6, $t0, 5\n' +
      '    lw   $t7, 12($a1)       # k3\n' +
      '    addu $t6, $t6, $t7\n' +
      '    xor  $t5, $t5, $t6\n' +
      '    addu $t1, $t1, $t5\n' +
      '    addiu $t4, $t4, -1\n' +
      '    bne  $t4, $0, tea_round\n' +
      '    sw   $t0, 0($a0)\n' +
      '    sw   $t1, 4($a0)\n' +
      '    jr $ra\n',
    rc4:
      'rc4:\n' +
      '    lw   $t8, 0($sp)        # S (5th arg, on stack)\n' +
      '    li   $t0, 0             # i\n' +
      'rc4_init:\n' +
      '    slti $t1, $t0, 256\n' +
      '    beq  $t1, $0, rc4_ksa0\n' +
      '    addu $t2, $t8, $t0\n' +
      '    sb   $t0, 0($t2)        # S[i] = i\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    rc4_init\n' +
      'rc4_ksa0:\n' +
      '    li   $t0, 0             # i\n' +
      '    li   $t1, 0             # j\n' +
      '    li   $t9, 0             # ki\n' +
      'rc4_ksa:\n' +
      '    slti $t2, $t0, 256\n' +
      '    beq  $t2, $0, rc4_prga0\n' +
      '    addu $t3, $t8, $t0\n' +
      '    lbu  $t4, 0($t3)        # S[i]\n' +
      '    addu $t1, $t1, $t4      # j += S[i]\n' +
      '    addu $t5, $a0, $t9\n' +
      '    lbu  $t5, 0($t5)        # key[ki]\n' +
      '    addu $t1, $t1, $t5      # j += key[ki]\n' +
      '    andi $t1, $t1, 255      # j &= 255\n' +
      '    addu $t6, $t8, $t1      # &S[j]\n' +
      '    lbu  $t7, 0($t6)        # S[j]\n' +
      '    sb   $t7, 0($t3)        # S[i] = S[j]\n' +
      '    sb   $t4, 0($t6)        # S[j] = old S[i]\n' +
      '    addiu $t9, $t9, 1       # ki++\n' +
      '    bne  $t9, $a1, rc4_kski\n' +
      '    li   $t9, 0             # wrap at klen\n' +
      'rc4_kski:\n' +
      '    addiu $t0, $t0, 1\n' +
      '    j    rc4_ksa\n' +
      'rc4_prga0:\n' +
      '    li   $t0, 0             # i\n' +
      '    li   $t1, 0             # j\n' +
      '    li   $t9, 0             # k (buf index)\n' +
      'rc4_prga:\n' +
      '    slt  $t2, $t9, $a3\n' +
      '    beq  $t2, $0, rc4_done\n' +
      '    addiu $t0, $t0, 1\n' +
      '    andi $t0, $t0, 255      # i = (i+1)&255\n' +
      '    addu $t3, $t8, $t0      # &S[i]\n' +
      '    lbu  $t4, 0($t3)        # S[i]\n' +
      '    addu $t1, $t1, $t4\n' +
      '    andi $t1, $t1, 255      # j = (j+S[i])&255\n' +
      '    addu $t6, $t8, $t1      # &S[j]\n' +
      '    lbu  $t7, 0($t6)        # S[j]\n' +
      '    sb   $t7, 0($t3)        # swap S[i],S[j]\n' +
      '    sb   $t4, 0($t6)\n' +
      '    addu $t5, $t7, $t4      # S[i]+S[j]\n' +
      '    andi $t5, $t5, 255\n' +
      '    addu $t5, $t8, $t5\n' +
      '    lbu  $t5, 0($t5)        # keystream byte\n' +
      '    addu $t6, $a2, $t9      # &buf[k]\n' +
      '    lbu  $t7, 0($t6)\n' +
      '    xor  $t7, $t7, $t5\n' +
      '    sb   $t7, 0($t6)        # buf[k] ^= ks\n' +
      '    addiu $t9, $t9, 1\n' +
      '    j    rc4_prga\n' +
      'rc4_done:\n' +
      '    jr $ra\n',
    lcg:
      'lcg:\n' +
      '    lui  $t0, 0x0019        # 1664525 = 0x0019660D\n' +
      '    ori  $t0, $t0, 0x660D\n' +
      '    mul  $v0, $a0, $t0      # x * 1664525\n' +
      '    lui  $t1, 0x3C6E        # 1013904223 = 0x3C6EF35F\n' +
      '    ori  $t1, $t1, 0xF35F\n' +
      '    addu $v0, $v0, $t1\n' +
      '    jr $ra\n'
  });
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
