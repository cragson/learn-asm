/*
 * learn-asm — x86 (32-bit) starter skeletons + reference solutions.
 * ABI: cdecl. No argument registers. Args on stack:
 *   [esp]   = return address
 *   [esp+4] = arg0, [esp+8] = arg1, ...
 * Return value in eax. IMPORTANT: read args BEFORE any push/pop (they move esp).
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  ASM.starters = ASM.starters || {}; ASM.solutions = ASM.solutions || {};

  ASM.starters.x86 = {
    ds_bsearch: 'bsearch:\n    ; args: (a = sorted array, n, target)   |   return index or -1 in eax\n    \n    ret\n',
    ds_reverse: 'reverse:\n    ; args: (a = byte buffer, n)   |   reverse in place, no return\n    \n    ret\n',
    ds_count: 'count:\n    ; args: (a, n, val)   |   return the count in eax\n    \n    ret\n',
    cw_rgb565: 'rgb565:\n    ; unsigned rgb565(unsigned r, unsigned g, unsigned b)   (par 13)\n    \n    ret\n',
    cw_round_pow2: 'round_pow2:\n    ; unsigned round_pow2(unsigned x)   (par 22)\n    \n    ret\n',
    cw_avg: 'avg:\n    ; unsigned avg(unsigned a, unsigned b)   (par 10)\n    \n    ret\n',
    cw_parity: 'parity:\n    ; int parity(unsigned x)   (par 20)\n    \n    ret\n',
    cw_popcount: 'popcount:\n    ; arg: [esp+4] = x   |   return popcount in eax   (par 25 \u2014 beat the loop!)\n    \n    ret\n',
    add: 'add:\n    ; args: [esp+4] = a, [esp+8] = b   |   return in eax\n    \n    ret\n',
    max2: 'max2:\n    ; args: [esp+4] = a, [esp+8] = b   |   return in eax\n    \n    ret\n',
    abs_val: 'abs_val:\n    ; arg: [esp+4] = a   |   return in eax\n    \n    ret\n',
    is_even: 'is_even:\n    ; arg: [esp+4] = a   |   return 1/0 in eax\n    \n    ret\n',
    square: 'square:\n    ; arg: [esp+4] = a   |   return in eax\n    \n    ret\n',
    factorial: 'factorial:\n    ; arg: [esp+4] = n   |   return n! in eax\n    \n    ret\n',
    count_bits: 'count_bits:\n    ; arg: [esp+4] = x   |   return popcount in eax\n    \n    ret\n',
    gcd: 'gcd:\n    ; args: [esp+4] = a, [esp+8] = b   |   return gcd in eax\n    \n    ret\n',
    array_sum: 'array_sum:\n    ; args: [esp+4] = pointer, [esp+8] = n   |   return sum in eax\n    ; element i is at [ptr + i*4]\n    \n    ret\n',
    strlen_: 'strlen_:\n    ; arg: [esp+4] = pointer to string   |   return length in eax\n    ; load a byte with: movzx ecx, byte [ptr + idx]\n    \n    ret\n'
  };

  ASM.solutions.x86 = {
    ds_bsearch:
      'bsearch:\n    mov  edi, [esp+4]\n    mov  esi, [esp+8]\n    mov  edx, [esp+12]\n    xor  ecx, ecx\n    mov  ebx, esi\n    dec  ebx\n.loop:\n    cmp  ecx, ebx\n    jg   .nf\n    mov  eax, ecx\n    add  eax, ebx\n    shr  eax, 1\n    mov  esi, [edi + eax*4]\n    cmp  esi, edx\n    je   .done\n    jl   .lo\n    mov  ebx, eax\n    dec  ebx\n    jmp  .loop\n.lo:\n    mov  ecx, eax\n    inc  ecx\n    jmp  .loop\n.nf:\n    mov  eax, -1\n.done:\n    ret\n',
    ds_reverse:
      'reverse:\n    mov  edi, [esp+4]\n    mov  esi, [esp+8]\n    xor  ecx, ecx\n    mov  edx, esi\n    dec  edx\n.loop:\n    cmp  ecx, edx\n    jge  .done\n    movzx eax, byte [edi + ecx]\n    movzx ebx, byte [edi + edx]\n    mov  [edi + ecx], bl\n    mov  [edi + edx], al\n    inc  ecx\n    dec  edx\n    jmp  .loop\n.done:\n    ret\n',
    ds_count:
      'count:\n    mov  edi, [esp+4]\n    mov  esi, [esp+8]\n    mov  edx, [esp+12]\n    xor  eax, eax\n    xor  ecx, ecx\n.loop:\n    cmp  ecx, esi\n    jge  .done\n    mov  ebx, [edi + ecx*4]\n    cmp  ebx, edx\n    jne  .skip\n    inc  eax\n.skip:\n    inc  ecx\n    jmp  .loop\n.done:\n    ret\n',
    cw_rgb565:
      'rgb565:\n    mov  eax, [esp+4]\n    shr  eax, 3\n    shl  eax, 11\n    mov  ecx, [esp+8]\n    shr  ecx, 2\n    shl  ecx, 5\n    or   eax, ecx\n    mov  ecx, [esp+12]\n    shr  ecx, 3\n    or   eax, ecx\n    ret\n',
    cw_round_pow2:
      'round_pow2:\n    mov  eax, [esp+4]\n    sub  eax, 1\n    mov  ecx, eax\n    shr  ecx, 1\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 2\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 8\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 16\n    or   eax, ecx\n    add  eax, 1\n    ret\n',
    cw_avg:
      'avg:\n    mov  eax, [esp+4]\n    mov  edx, [esp+8]\n    mov  ecx, eax\n    and  eax, edx\n    xor  ecx, edx\n    shr  ecx, 1\n    add  eax, ecx\n    ret\n',
    cw_parity:
      'parity:\n    mov  eax, [esp+4]\n    mov  ecx, eax\n    shr  ecx, 16\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 8\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 2\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 1\n    xor  eax, ecx\n    and  eax, 1\n    ret\n',
    cw_popcount:
      'popcount:\n    mov  eax, [esp+4]\n    mov  ecx, eax\n    shr  ecx, 1\n    and  ecx, 0x55555555\n    sub  eax, ecx\n    mov  ecx, eax\n    and  eax, 0x33333333\n    shr  ecx, 2\n    and  ecx, 0x33333333\n    add  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    add  eax, ecx\n    and  eax, 0x0F0F0F0F\n    mov  ecx, eax\n    shr  ecx, 8\n    add  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 16\n    add  eax, ecx\n    and  eax, 0x3F\n    ret\n',
    add:
      'add:\n' +
      '    mov  eax, [esp+4]\n' +
      '    add  eax, [esp+8]\n' +
      '    ret\n',
    max2:
      'max2:\n' +
      '    mov  eax, [esp+4]  ; eax = a\n' +
      '    mov  ecx, [esp+8]  ; ecx = b\n' +
      '    cmp  eax, ecx      ; compare a, b\n' +
      '    cmovl eax, ecx     ; if a < b, take b\n' +
      '    ret\n',
    abs_val:
      'abs_val:\n' +
      '    mov  eax, [esp+4]\n' +
      '    cdq                ; edx = (a < 0) ? -1 : 0\n' +
      '    xor  eax, edx      ; flip bits if negative\n' +
      '    sub  eax, edx      ; add 1 if negative\n' +
      '    ret\n',
    is_even:
      'is_even:\n' +
      '    mov  eax, [esp+4]\n' +
      '    and  eax, 1        ; 1 if odd, 0 if even\n' +
      '    xor  eax, 1        ; flip -> 1 if even\n' +
      '    ret\n',
    square:
      'square:\n' +
      '    mov  eax, [esp+4]\n' +
      '    imul eax, eax\n' +
      '    ret\n',
    factorial:
      'factorial:\n' +
      '    mov  ecx, [esp+4]  ; counter = n\n' +
      '    mov  eax, 1        ; result\n' +
      '.loop:\n' +
      '    test ecx, ecx\n' +
      '    jz   .done\n' +
      '    imul eax, ecx\n' +
      '    dec  ecx\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    count_bits:
      'count_bits:\n' +
      '    mov  edx, [esp+4]  ; x\n' +
      '    xor  eax, eax      ; count = 0\n' +
      '.loop:\n' +
      '    test edx, edx\n' +
      '    jz   .done\n' +
      '    mov  ecx, edx\n' +
      '    and  ecx, 1\n' +
      '    add  eax, ecx\n' +
      '    shr  edx, 1\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    gcd:
      'gcd:\n' +
      '    mov  edi, [esp+4]  ; a\n' +
      '    mov  esi, [esp+8]  ; b\n' +
      '.loop:\n' +
      '    test esi, esi\n' +
      '    jz   .done\n' +
      '    mov  eax, edi\n' +
      '    cdq\n' +
      '    idiv esi           ; edx = a % b\n' +
      '    mov  edi, esi      ; a = b\n' +
      '    mov  esi, edx      ; b = a % b\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    mov  eax, edi\n' +
      '    ret\n',
    array_sum:
      'array_sum:\n' +
      '    mov  edi, [esp+4]  ; pointer\n' +
      '    mov  esi, [esp+8]  ; n\n' +
      '    xor  eax, eax      ; sum = 0\n' +
      '    xor  ecx, ecx      ; i = 0\n' +
      '.loop:\n' +
      '    cmp  ecx, esi\n' +
      '    jge  .done\n' +
      '    add  eax, [edi + ecx*4]\n' +
      '    inc  ecx\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    strlen_:
      'strlen_:\n' +
      '    mov  edi, [esp+4]  ; pointer\n' +
      '    xor  eax, eax      ; length = 0\n' +
      '.loop:\n' +
      '    movzx ecx, byte [edi + eax]\n' +
      '    test ecx, ecx\n' +
      '    jz   .done\n' +
      '    inc  eax\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n'
  };

  // ---- newer exercises ----------------------------------------------
  Object.assign(ASM.starters.x86, {
    negate: 'negate:\n    ; arg: [esp+4] = a   |   return in eax\n    \n    ret\n',
    min2: 'min2:\n    ; args: [esp+4] = a, [esp+8] = b   |   return in eax\n    \n    ret\n',
    clamp: 'clamp:\n    ; args: [esp+4] = x, [esp+8] = lo, [esp+12] = hi   |   return in eax\n    \n    ret\n',
    is_power_of_two: 'is_power_of_two:\n    ; arg: [esp+4] = x   |   return 1/0 in eax\n    \n    ret\n',
    reverse_bits: 'reverse_bits:\n    ; arg: [esp+4] = x   |   return reversed bits in eax\n    \n    ret\n',
    fib: 'fib:\n    ; arg: [esp+4] = n   |   return fib(n) in eax\n    \n    ret\n',
    power: 'power:\n    ; args: [esp+4] = base, [esp+8] = exp   |   return in eax\n    \n    ret\n',
    array_max: 'array_max:\n    ; args: [esp+4] = pointer, [esp+8] = n   |   return max in eax\n    \n    ret\n',
    to_upper: 'to_upper:\n    ; arg: [esp+4] = pointer to string (modify in place)\n    \n    ret\n',
    strcmp_: 'strcmp_:\n    ; args: [esp+4] = a, [esp+8] = b   |   return byte difference in eax\n    \n    ret\n',
    otp_xor: 'otp_xor:\n    ; args: [esp+4] = buf, [esp+8] = n, [esp+12] = key (modify buf in place)\n    \n    ret\n',
    fnv1a: 'fnv1a:\n    ; arg: [esp+4] = pointer to string   |   return hash in eax\n    ; seed 0x811c9dc5, prime 0x01000193\n    \n    ret\n'
  });

  Object.assign(ASM.solutions.x86, {
    negate:
      'negate:\n' +
      '    mov  eax, [esp+4]\n' +
      '    neg  eax\n' +
      '    ret\n',
    min2:
      'min2:\n' +
      '    mov  eax, [esp+4]  ; eax = a\n' +
      '    mov  ecx, [esp+8]  ; ecx = b\n' +
      '    cmp  eax, ecx\n' +
      '    cmovg eax, ecx     ; if a > b, take b\n' +
      '    ret\n',
    clamp:
      'clamp:\n' +
      '    mov  eax, [esp+4]  ; x\n' +
      '    mov  ecx, [esp+8]  ; lo\n' +
      '    mov  edx, [esp+12] ; hi\n' +
      '    cmp  eax, ecx\n' +
      '    cmovl eax, ecx     ; x < lo -> lo\n' +
      '    cmp  eax, edx\n' +
      '    cmovg eax, edx     ; x > hi -> hi\n' +
      '    ret\n',
    is_power_of_two:
      'is_power_of_two:\n' +
      '    mov  edx, [esp+4]  ; x\n' +
      '    xor  eax, eax\n' +
      '    test edx, edx\n' +
      '    jz   .done         ; 0 is not a power of two\n' +
      '    mov  ecx, edx\n' +
      '    sub  ecx, 1\n' +
      '    and  ecx, edx      ; x & (x-1)\n' +
      '    sete al            ; 1 if that is zero\n' +
      '.done:\n' +
      '    ret\n',
    reverse_bits:
      'reverse_bits:\n' +
      '    mov  edi, [esp+4]  ; x\n' +
      '    xor  eax, eax      ; r = 0\n' +
      '    mov  ecx, 32       ; 32 bits\n' +
      '.loop:\n' +
      '    shl  eax, 1\n' +
      '    mov  edx, edi\n' +
      '    and  edx, 1\n' +
      '    or   eax, edx\n' +
      '    shr  edi, 1\n' +
      '    dec  ecx\n' +
      '    jnz  .loop\n' +
      '    ret\n',
    fib:
      'fib:\n' +
      '    mov  edi, [esp+4]  ; n\n' +
      '    xor  eax, eax      ; a = 0\n' +
      '    mov  ecx, 1        ; b = 1\n' +
      '.loop:\n' +
      '    test edi, edi\n' +
      '    jle  .done\n' +
      '    mov  edx, eax\n' +
      '    add  edx, ecx      ; t = a + b\n' +
      '    mov  eax, ecx      ; a = b\n' +
      '    mov  ecx, edx      ; b = t\n' +
      '    dec  edi\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    power:
      'power:\n' +
      '    mov  edi, [esp+4]  ; base\n' +
      '    mov  esi, [esp+8]  ; exp\n' +
      '    mov  eax, 1        ; r = 1\n' +
      '.loop:\n' +
      '    test esi, esi\n' +
      '    jle  .done\n' +
      '    imul eax, edi      ; r *= base\n' +
      '    dec  esi\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    array_max:
      'array_max:\n' +
      '    mov  edi, [esp+4]  ; pointer\n' +
      '    mov  esi, [esp+8]  ; n\n' +
      '    mov  eax, [edi]    ; m = a[0]\n' +
      '    mov  ecx, 1        ; i = 1\n' +
      '.loop:\n' +
      '    cmp  ecx, esi\n' +
      '    jge  .done\n' +
      '    mov  edx, [edi + ecx*4]\n' +
      '    cmp  edx, eax\n' +
      '    cmovg eax, edx     ; keep the larger\n' +
      '    inc  ecx\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    to_upper:
      'to_upper:\n' +
      '    mov  edi, [esp+4]  ; p = s\n' +
      '.loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .done\n' +
      '    cmp  al, 0x61      ; \'a\'\n' +
      '    jb   .next\n' +
      '    cmp  al, 0x7a      ; \'z\'\n' +
      '    ja   .next\n' +
      '    sub  al, 0x20      ; to uppercase\n' +
      '    mov  [edi], al\n' +
      '.next:\n' +
      '    inc  edi\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    strcmp_:
      'strcmp_:\n' +
      '    mov  edi, [esp+4]  ; a\n' +
      '    mov  esi, [esp+8]  ; b\n' +
      '.loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    movzx ecx, byte [esi]\n' +
      '    cmp  al, cl\n' +
      '    jne  .diff\n' +
      '    test al, al\n' +
      '    jz   .equal\n' +
      '    inc  edi\n' +
      '    inc  esi\n' +
      '    jmp  .loop\n' +
      '.diff:\n' +
      '    sub  eax, ecx\n' +
      '    ret\n' +
      '.equal:\n' +
      '    xor  eax, eax\n' +
      '    ret\n',
    otp_xor:
      'otp_xor:\n' +
      '    mov  edi, [esp+4]  ; buf\n' +
      '    mov  esi, [esp+8]  ; n\n' +
      '    mov  edx, [esp+12] ; key\n' +
      '    xor  ecx, ecx      ; i = 0\n' +
      '.loop:\n' +
      '    cmp  ecx, esi\n' +
      '    jge  .done\n' +
      '    movzx eax, byte [edi + ecx]\n' +
      '    xor  eax, edx      ; ^ key (low byte)\n' +
      '    mov  [edi + ecx], al\n' +
      '    inc  ecx\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    fnv1a:
      'fnv1a:\n' +
      '    mov  edi, [esp+4]      ; s\n' +
      '    mov  eax, 0x811c9dc5   ; h = 2166136261\n' +
      '    mov  edx, 0x01000193   ; FNV prime\n' +
      '.loop:\n' +
      '    movzx ecx, byte [edi]\n' +
      '    test cl, cl\n' +
      '    jz   .done\n' +
      '    xor  eax, ecx          ; h ^= byte\n' +
      '    imul eax, edx          ; h *= prime\n' +
      '    inc  edi\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n'
  });

  // ---- calling-convention exercises (x86) ---------------------------
  Object.assign(ASM.starters.x86, {
    cc_stdcall: 'sum3:\n    ; __stdcall: args at [esp+4],[esp+8],[esp+12]; clean with `ret 12`\n    \n    ret 12\n',
    cc_fastcall: 'sum3f:\n    ; __fastcall: a=ecx, b=edx, c=[esp+4]; clean with `ret 4`\n    \n    ret 4\n',
    cc_thiscall: 'sum_obj:\n    ; __thiscall: this=ecx (-> int), k=[esp+4]; clean with `ret 4`\n    \n    ret 4\n'
  });
  Object.assign(ASM.solutions.x86, {
    cc_stdcall:
      'sum3:\n    mov  eax, [esp+4]\n    add  eax, [esp+8]\n    add  eax, [esp+12]\n    ret  12        ; callee pops 3 args (stdcall)\n',
    cc_fastcall:
      'sum3f:\n    mov  eax, ecx      ; a\n    add  eax, edx      ; + b\n    add  eax, [esp+4]  ; + c (the stack arg)\n    ret  4             ; callee pops the 1 stack arg\n',
    cc_thiscall:
      'sum_obj:\n    mov  eax, [ecx]    ; this->value\n    add  eax, [esp+4]  ; + k\n    ret  4             ; callee pops k\n'
  });

  // ---- cryptography exercises (x86) ---------------------------------
  Object.assign(ASM.starters.x86, {
    caesar: 'caesar:\n    ; args: [esp+4] = string, [esp+8] = shift (0..25) — modify in place\n    \n    ret\n',
    rot13: 'rot13:\n    ; arg: [esp+4] = string — modify in place\n    \n    ret\n',
    subst: 'subst:\n    ; args: [esp+4] = string, [esp+8] = 26-byte table for a..z — modify in place\n    \n    ret\n',
    vigenere: 'vigenere:\n    ; args: [esp+4] = string (a..z), [esp+8] = key (a..z, repeats) — modify in place\n    \n    ret\n',
    xor_repeat: 'xor_repeat:\n    ; args: [esp+4] = buf, [esp+8] = n, [esp+12] = key, [esp+16] = klen — modify buf in place\n    \n    ret\n',
    djb2: 'djb2:\n    ; arg: [esp+4] = string — return hash in eax\n    \n    ret\n',
    adler32: 'adler32:\n    ; arg: [esp+4] = string — return checksum in eax\n    \n    ret\n',
    crc32: 'crc32:\n    ; arg: [esp+4] = string — return CRC-32 in eax\n    \n    ret\n'
  });
  Object.assign(ASM.solutions.x86, {
    caesar:
      'caesar:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  ecx, [esp+8]   ; shift\n' +
      '.cae_loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .cae_done\n' +
      '    cmp  al, 0x61       ; \'a\'\n' +
      '    jb   .cae_upper\n' +
      '    cmp  al, 0x7a       ; \'z\'\n' +
      '    ja   .cae_next\n' +
      '    sub  al, 0x61\n' +
      '    add  al, cl\n' +
      '    cmp  al, 26\n' +
      '    jb   .cae_lst\n' +
      '    sub  al, 26\n' +
      '.cae_lst:\n' +
      '    add  al, 0x61\n' +
      '    mov  [edi], al\n' +
      '    jmp  .cae_next\n' +
      '.cae_upper:\n' +
      '    cmp  al, 0x41       ; \'A\'\n' +
      '    jb   .cae_next\n' +
      '    cmp  al, 0x5a       ; \'Z\'\n' +
      '    ja   .cae_next\n' +
      '    sub  al, 0x41\n' +
      '    add  al, cl\n' +
      '    cmp  al, 26\n' +
      '    jb   .cae_ust\n' +
      '    sub  al, 26\n' +
      '.cae_ust:\n' +
      '    add  al, 0x41\n' +
      '    mov  [edi], al\n' +
      '.cae_next:\n' +
      '    inc  edi\n' +
      '    jmp  .cae_loop\n' +
      '.cae_done:\n' +
      '    ret\n',
    rot13:
      'rot13:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '.rot_loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .rot_done\n' +
      '    cmp  al, 0x61\n' +
      '    jb   .rot_up\n' +
      '    cmp  al, 0x7a\n' +
      '    ja   .rot_next\n' +
      '    sub  al, 0x61\n' +
      '    add  al, 13\n' +
      '    cmp  al, 26\n' +
      '    jb   .rot_ls\n' +
      '    sub  al, 26\n' +
      '.rot_ls:\n' +
      '    add  al, 0x61\n' +
      '    mov  [edi], al\n' +
      '    jmp  .rot_next\n' +
      '.rot_up:\n' +
      '    cmp  al, 0x41\n' +
      '    jb   .rot_next\n' +
      '    cmp  al, 0x5a\n' +
      '    ja   .rot_next\n' +
      '    sub  al, 0x41\n' +
      '    add  al, 13\n' +
      '    cmp  al, 26\n' +
      '    jb   .rot_us\n' +
      '    sub  al, 26\n' +
      '.rot_us:\n' +
      '    add  al, 0x41\n' +
      '    mov  [edi], al\n' +
      '.rot_next:\n' +
      '    inc  edi\n' +
      '    jmp  .rot_loop\n' +
      '.rot_done:\n' +
      '    ret\n',
    subst:
      'subst:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  esi, [esp+8]   ; table\n' +
      '.sub_loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .sub_done\n' +
      '    cmp  al, 0x61\n' +
      '    jb   .sub_next\n' +
      '    cmp  al, 0x7a\n' +
      '    ja   .sub_next\n' +
      '    sub  eax, 0x61\n' +
      '    movzx eax, byte [esi + eax]   ; table[c-\'a\']\n' +
      '    mov  [edi], al\n' +
      '.sub_next:\n' +
      '    inc  edi\n' +
      '    jmp  .sub_loop\n' +
      '.sub_done:\n' +
      '    ret\n',
    vigenere:
      'vigenere:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  esi, [esp+8]   ; key\n' +
      '    xor  ecx, ecx       ; ki = 0\n' +
      '.vig_loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .vig_done\n' +
      '    movzx edx, byte [esi + ecx]   ; key[ki]\n' +
      '    sub  al, 0x61\n' +
      '    sub  dl, 0x61\n' +
      '    add  al, dl\n' +
      '    cmp  al, 26\n' +
      '    jb   .vig_st\n' +
      '    sub  al, 26\n' +
      '.vig_st:\n' +
      '    add  al, 0x61\n' +
      '    mov  [edi], al\n' +
      '    inc  ecx\n' +
      '    movzx edx, byte [esi + ecx]\n' +
      '    test dl, dl\n' +
      '    jnz  .vig_noreset\n' +
      '    xor  ecx, ecx       ; wrap key index\n' +
      '.vig_noreset:\n' +
      '    inc  edi\n' +
      '    jmp  .vig_loop\n' +
      '.vig_done:\n' +
      '    ret\n',
    xor_repeat:
      'xor_repeat:\n' +
      '    mov  edi, [esp+4]   ; buf\n' +
      '    mov  esi, [esp+12]  ; key\n' +
      '    xor  ecx, ecx       ; i = 0\n' +
      '    xor  edx, edx       ; ki = 0\n' +
      '.xr_loop:\n' +
      '    cmp  ecx, [esp+8]   ; i < n ?\n' +
      '    jge  .xr_done\n' +
      '    movzx eax, byte [edi + ecx]   ; buf[i]\n' +
      '    movzx ebx, byte [esi + edx]   ; key[ki]\n' +
      '    xor  al, bl                   ; buf[i] ^ key[ki]\n' +
      '    mov  [edi + ecx], al          ; store back\n' +
      '    inc  edx\n' +
      '    cmp  edx, [esp+16] ; ki == klen ?\n' +
      '    jne  .xr_noreset\n' +
      '    xor  edx, edx       ; ki = 0\n' +
      '.xr_noreset:\n' +
      '    inc  ecx\n' +
      '    jmp  .xr_loop\n' +
      '.xr_done:\n' +
      '    ret\n',
    djb2:
      'djb2:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  eax, 5381\n' +
      '.djb_loop:\n' +
      '    movzx ecx, byte [edi]\n' +
      '    test cl, cl\n' +
      '    jz   .djb_done\n' +
      '    mov  edx, eax\n' +
      '    shl  edx, 5\n' +
      '    add  edx, eax       ; h*33 = (h<<5)+h\n' +
      '    add  edx, ecx       ; + byte\n' +
      '    mov  eax, edx\n' +
      '    inc  edi\n' +
      '    jmp  .djb_loop\n' +
      '.djb_done:\n' +
      '    ret\n',
    adler32:
      'adler32:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  eax, 1         ; a\n' +
      '    xor  edx, edx       ; b\n' +
      '.adl_loop:\n' +
      '    movzx ecx, byte [edi]\n' +
      '    test cl, cl\n' +
      '    jz   .adl_done\n' +
      '    add  eax, ecx\n' +
      '    cmp  eax, 65521\n' +
      '    jb   .adl_aok\n' +
      '    sub  eax, 65521\n' +
      '.adl_aok:\n' +
      '    add  edx, eax\n' +
      '    cmp  edx, 65521\n' +
      '    jb   .adl_bok\n' +
      '    sub  edx, 65521\n' +
      '.adl_bok:\n' +
      '    inc  edi\n' +
      '    jmp  .adl_loop\n' +
      '.adl_done:\n' +
      '    shl  edx, 16\n' +
      '    or   eax, edx       ; (b<<16) | a\n' +
      '    ret\n',
    crc32:
      'crc32:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  eax, 0xFFFFFFFF\n' +
      '.crc_byte:\n' +
      '    movzx ecx, byte [edi]\n' +
      '    test cl, cl\n' +
      '    jz   .crc_done\n' +
      '    xor  eax, ecx\n' +
      '    mov  edx, 8\n' +
      '.crc_bit:\n' +
      '    test eax, 1\n' +
      '    jz   .crc_sh\n' +
      '    shr  eax, 1\n' +
      '    xor  eax, 0xEDB88320\n' +
      '    jmp  .crc_bn\n' +
      '.crc_sh:\n' +
      '    shr  eax, 1\n' +
      '.crc_bn:\n' +
      '    dec  edx\n' +
      '    jnz  .crc_bit\n' +
      '    inc  edi\n' +
      '    jmp  .crc_byte\n' +
      '.crc_done:\n' +
      '    not  eax\n' +
      '    ret\n'
  });

  // ---- advanced crypto / encoding / number theory (x86) -------------
  Object.assign(ASM.starters.x86, {
    hex_encode: 'hex_encode:\n    ; [esp+4]=in, [esp+8]=n, [esp+12]=out (2*n bytes)\n    \n    ret\n',
    base64_encode: 'base64_encode:\n    ; [esp+4]=in, [esp+8]=n, [esp+12]=out, [esp+16]=alphabet[64]\n    \n    ret\n',
    affine: 'affine:\n    ; [esp+4]=s, [esp+8]=a, [esp+12]=b — modify in place\n    \n    ret\n',
    tea: 'tea_encrypt:\n    ; [esp+4]=v[2], [esp+8]=key[4] — encrypt block in place\n    \n    ret\n',
    rc4: 'rc4:\n    ; [esp+4]=key, [esp+8]=klen, [esp+12]=buf, [esp+16]=n, [esp+20]=S[256] scratch\n    \n    ret\n',
    lcg: 'lcg:\n    ; [esp+4]=x — return next state in eax\n    \n    ret\n',
    modpow: 'modpow:\n    ; [esp+4]=base, [esp+8]=exp, [esp+12]=mod — return in eax\n    \n    ret\n'
  });
  Object.assign(ASM.solutions.x86, {
    hex_encode:
      'hex_encode:\n' +
      '    mov  esi, [esp+4]   ; in\n' +
      '    mov  edx, [esp+8]   ; n\n' +
      '    mov  edi, [esp+12]  ; out\n' +
      '    xor  ecx, ecx       ; i = 0\n' +
      '.he_loop:\n' +
      '    cmp  ecx, edx\n' +
      '    jge  .he_done\n' +
      '    movzx eax, byte [esi + ecx]   ; in[i]\n' +
      '    mov  ebx, eax\n' +
      '    shr  ebx, 4         ; hi nibble\n' +
      '    and  eax, 0x0F      ; lo nibble\n' +
      '    cmp  ebx, 10\n' +
      '    jb   .he_hi0\n' +
      '    add  ebx, 87        ; \'a\'-10\n' +
      '    jmp  .he_hist\n' +
      '.he_hi0:\n' +
      '    add  ebx, 48        ; \'0\'\n' +
      '.he_hist:\n' +
      '    mov  [edi + ecx*2], bl\n' +
      '    cmp  eax, 10\n' +
      '    jb   .he_lo0\n' +
      '    add  eax, 87\n' +
      '    jmp  .he_lost\n' +
      '.he_lo0:\n' +
      '    add  eax, 48\n' +
      '.he_lost:\n' +
      '    mov  [edi + ecx*2 + 1], al\n' +
      '    inc  ecx\n' +
      '    jmp  .he_loop\n' +
      '.he_done:\n' +
      '    ret\n',
    base64_encode:
      'base64_encode:\n' +
      '    mov  esi, [esp+4]   ; in\n' +
      '    mov  edi, [esp+12]  ; out\n' +
      '    xor  ecx, ecx       ; i (input index)\n' +
      '.b64_loop:\n' +
      '    cmp  ecx, [esp+8]\n' +
      '    jge  .b64_done\n' +
      '    mov  edx, [esp+8]\n' +
      '    sub  edx, ecx       ; rem = n - i\n' +
      '    movzx eax, byte [esi + ecx]\n' +
      '    shl  eax, 16        ; v = b0 << 16\n' +
      '    cmp  edx, 2\n' +
      '    jl   .b64_emit\n' +
      '    movzx ebx, byte [esi + ecx + 1]\n' +
      '    shl  ebx, 8\n' +
      '    or   eax, ebx\n' +
      '    cmp  edx, 3\n' +
      '    jl   .b64_emit\n' +
      '    movzx ebx, byte [esi + ecx + 2]\n' +
      '    or   eax, ebx\n' +
      '.b64_emit:\n' +
      '    mov  ebx, eax\n' +
      '    shr  ebx, 18\n' +
      '    and  ebx, 63\n' +
      '    add  ebx, [esp+16]\n' +
      '    movzx ebx, byte [ebx]\n' +
      '    mov  [edi], bl      ; out[o]\n' +
      '    mov  ebx, eax\n' +
      '    shr  ebx, 12\n' +
      '    and  ebx, 63\n' +
      '    add  ebx, [esp+16]\n' +
      '    movzx ebx, byte [ebx]\n' +
      '    mov  [edi + 1], bl  ; out[o+1]\n' +
      '    cmp  edx, 2\n' +
      '    jl   .b64_c2pad\n' +
      '    mov  ebx, eax\n' +
      '    shr  ebx, 6\n' +
      '    and  ebx, 63\n' +
      '    add  ebx, [esp+16]\n' +
      '    movzx ebx, byte [ebx]\n' +
      '    mov  [edi + 2], bl\n' +
      '    jmp  .b64_c3\n' +
      '.b64_c2pad:\n' +
      '    mov  byte [edi + 2], 0x3D   ; \'=\'\n' +
      '.b64_c3:\n' +
      '    cmp  edx, 3\n' +
      '    jl   .b64_c3pad\n' +
      '    mov  ebx, eax\n' +
      '    and  ebx, 63\n' +
      '    add  ebx, [esp+16]\n' +
      '    movzx ebx, byte [ebx]\n' +
      '    mov  [edi + 3], bl\n' +
      '    jmp  .b64_adv\n' +
      '.b64_c3pad:\n' +
      '    mov  byte [edi + 3], 0x3D\n' +
      '.b64_adv:\n' +
      '    add  edi, 4         ; o += 4\n' +
      '    add  ecx, 3         ; i += 3\n' +
      '    jmp  .b64_loop\n' +
      '.b64_done:\n' +
      '    ret\n',
    affine:
      'affine:\n' +
      '    mov  edi, [esp+4]   ; s\n' +
      '    mov  esi, [esp+8]   ; a\n' +
      '    mov  edx, [esp+12]  ; b\n' +
      '.aff_loop:\n' +
      '    movzx eax, byte [edi]\n' +
      '    test al, al\n' +
      '    jz   .aff_done\n' +
      '    cmp  al, 0x61       ; \'a\'\n' +
      '    jb   .aff_next\n' +
      '    cmp  al, 0x7a       ; \'z\'\n' +
      '    ja   .aff_next\n' +
      '    sub  eax, 0x61      ; x = c - \'a\'\n' +
      '    imul eax, esi       ; a*x\n' +
      '    add  eax, edx       ; + b\n' +
      '.aff_mod:\n' +
      '    cmp  eax, 26\n' +
      '    jb   .aff_modd\n' +
      '    sub  eax, 26\n' +
      '    jmp  .aff_mod\n' +
      '.aff_modd:\n' +
      '    add  eax, 0x61\n' +
      '    mov  [edi], al\n' +
      '.aff_next:\n' +
      '    inc  edi\n' +
      '    jmp  .aff_loop\n' +
      '.aff_done:\n' +
      '    ret\n',
    tea:
      'tea_encrypt:\n' +
      '    mov  esi, [esp+8]   ; key pointer\n' +
      '    mov  edx, [esp+4]   ; v pointer\n' +
      '    mov  eax, [edx]     ; v0\n' +
      '    mov  ebx, [edx + 4] ; v1\n' +
      '    xor  ecx, ecx       ; sum = 0\n' +
      '.tea_round:\n' +
      '    add  ecx, 0x9E3779B9         ; sum += delta\n' +
      '    mov  edx, ebx\n' +
      '    shl  edx, 4\n' +
      '    add  edx, [esi]              ; (v1<<4) + k0\n' +
      '    mov  edi, ebx\n' +
      '    add  edi, ecx               ; v1 + sum\n' +
      '    xor  edx, edi\n' +
      '    mov  edi, ebx\n' +
      '    shr  edi, 5\n' +
      '    add  edi, [esi + 4]         ; (v1>>5) + k1\n' +
      '    xor  edx, edi\n' +
      '    add  eax, edx               ; v0 +=\n' +
      '    mov  edx, eax\n' +
      '    shl  edx, 4\n' +
      '    add  edx, [esi + 8]         ; (v0<<4) + k2\n' +
      '    mov  edi, eax\n' +
      '    add  edi, ecx               ; v0 + sum\n' +
      '    xor  edx, edi\n' +
      '    mov  edi, eax\n' +
      '    shr  edi, 5\n' +
      '    add  edi, [esi + 12]        ; (v0>>5) + k3\n' +
      '    xor  edx, edi\n' +
      '    add  ebx, edx               ; v1 +=\n' +
      '    cmp  ecx, 0xC6EF3720        ; 32 * delta\n' +
      '    jne  .tea_round\n' +
      '    mov  edx, [esp+4]   ; v pointer\n' +
      '    mov  [edx], eax     ; v[0] = v0\n' +
      '    mov  [edx + 4], ebx ; v[1] = v1\n' +
      '    ret\n',
    rc4:
      'rc4:\n' +
      '    mov  edi, [esp+20]  ; S\n' +
      '    xor  eax, eax\n' +
      '.rc4_init:\n' +
      '    mov  [edi + eax], al         ; S[i] = i\n' +
      '    inc  eax\n' +
      '    cmp  eax, 256\n' +
      '    jb   .rc4_init\n' +
      '    xor  eax, eax       ; i\n' +
      '    xor  ecx, ecx       ; j\n' +
      '    xor  esi, esi       ; ki\n' +
      '.rc4_ksa:\n' +
      '    movzx ebx, byte [edi + eax]  ; S[i]\n' +
      '    add  ecx, ebx               ; j += S[i]\n' +
      '    mov  edx, [esp+4]           ; key pointer\n' +
      '    movzx edx, byte [edx + esi] ; key[ki]\n' +
      '    add  ecx, edx\n' +
      '    and  ecx, 255               ; j &= 255\n' +
      '    movzx edx, byte [edi + ecx] ; S[j]\n' +
      '    mov  [edi + eax], dl        ; S[i] = S[j]\n' +
      '    mov  [edi + ecx], bl        ; S[j] = old S[i]\n' +
      '    inc  esi\n' +
      '    cmp  esi, [esp+8]           ; ki == klen ?\n' +
      '    jne  .rc4_kski\n' +
      '    xor  esi, esi               ; ki wraps at klen\n' +
      '.rc4_kski:\n' +
      '    inc  eax\n' +
      '    cmp  eax, 256\n' +
      '    jb   .rc4_ksa\n' +
      '    xor  eax, eax       ; i\n' +
      '    xor  ecx, ecx       ; j\n' +
      '    xor  esi, esi       ; k (buf index)\n' +
      '.rc4_prga:\n' +
      '    cmp  esi, [esp+16]          ; k < n ?\n' +
      '    jge  .rc4_done\n' +
      '    inc  eax\n' +
      '    and  eax, 255               ; i = (i+1) & 255\n' +
      '    movzx ebx, byte [edi + eax] ; S[i]\n' +
      '    add  ecx, ebx\n' +
      '    and  ecx, 255               ; j = (j+S[i]) & 255\n' +
      '    movzx edx, byte [edi + ecx] ; S[j]\n' +
      '    mov  [edi + eax], dl        ; swap S[i],S[j]\n' +
      '    mov  [edi + ecx], bl\n' +
      '    add  ebx, edx               ; S[i]+S[j]\n' +
      '    and  ebx, 255\n' +
      '    movzx ebx, byte [edi + ebx] ; keystream byte\n' +
      '    mov  edx, [esp+12]          ; buf pointer\n' +
      '    xor  byte [edx + esi], bl   ; buf[k] ^= keystream\n' +
      '    inc  esi\n' +
      '    jmp  .rc4_prga\n' +
      '.rc4_done:\n' +
      '    ret\n',
    lcg:
      'lcg:\n' +
      '    mov  eax, [esp+4]\n' +
      '    imul eax, 1664525\n' +
      '    add  eax, 1013904223\n' +
      '    ret\n',
    modpow:
      'modpow:\n' +
      '    mov  esi, [esp+12]  ; m\n' +
      '    mov  eax, [esp+4]   ; base\n' +
      '    xor  edx, edx\n' +
      '    div  esi            ; edx = base % m\n' +
      '    mov  edi, edx       ; b\n' +
      '    mov  ebx, 1         ; result\n' +
      '    mov  ecx, [esp+8]   ; exp\n' +
      '.mp_loop:\n' +
      '    test ecx, ecx\n' +
      '    jz   .mp_done\n' +
      '    test ecx, 1\n' +
      '    jz   .mp_sq\n' +
      '    mov  eax, ebx\n' +
      '    mul  edi            ; edx:eax = result * b\n' +
      '    div  esi            ; edx = (result*b) % m\n' +
      '    mov  ebx, edx\n' +
      '.mp_sq:\n' +
      '    mov  eax, edi\n' +
      '    mul  edi            ; edx:eax = b*b\n' +
      '    div  esi            ; edx = (b*b) % m\n' +
      '    mov  edi, edx\n' +
      '    shr  ecx, 1\n' +
      '    jmp  .mp_loop\n' +
      '.mp_done:\n' +
      '    mov  eax, ebx\n' +
      '    ret\n'
  });
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
