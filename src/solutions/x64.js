/*
 * learn-asm — x86-64 starter skeletons + reference solutions.
 * ABI: System V AMD64. Integer args: rdi, rsi, rdx, rcx, r8, r9. Return: eax/rax.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  ASM.starters = ASM.starters || {}; ASM.solutions = ASM.solutions || {};

  ASM.starters.x64 = {
    ds_bsearch: 'bsearch:\n    ; args: (a = sorted array, n, target)   |   return index or -1 in eax\n    \n    ret\n',
    ds_reverse: 'reverse:\n    ; args: (a = byte buffer, n)   |   reverse in place, no return\n    \n    ret\n',
    ds_count: 'count:\n    ; args: (a, n, val)   |   return the count in eax\n    \n    ret\n',
    cw_rgb565: 'rgb565:\n    ; unsigned rgb565(unsigned r, unsigned g, unsigned b)   (par 13)\n    \n    ret\n',
    cw_round_pow2: 'round_pow2:\n    ; unsigned round_pow2(unsigned x)   (par 22)\n    \n    ret\n',
    cw_avg: 'avg:\n    ; unsigned avg(unsigned a, unsigned b)   (par 10)\n    \n    ret\n',
    cw_parity: 'parity:\n    ; int parity(unsigned x)   (par 20)\n    \n    ret\n',
    cw_popcount: 'popcount:\n    ; arg: edi = x   |   return popcount in eax   (par 25 \u2014 beat the loop!)\n    \n    ret\n',
    add: 'add:\n    ; args: edi = a, esi = b   |   return in eax\n    \n    ret\n',
    max2: 'max2:\n    ; args: edi = a, esi = b   |   return in eax\n    \n    ret\n',
    abs_val: 'abs_val:\n    ; arg: edi = a   |   return in eax\n    \n    ret\n',
    is_even: 'is_even:\n    ; arg: edi = a   |   return 1/0 in eax\n    \n    ret\n',
    square: 'square:\n    ; arg: edi = a   |   return in eax\n    \n    ret\n',
    factorial: 'factorial:\n    ; arg: edi = n   |   return n! in eax\n    \n    ret\n',
    count_bits: 'count_bits:\n    ; arg: edi = x   |   return popcount in eax\n    \n    ret\n',
    gcd: 'gcd:\n    ; args: edi = a, esi = b   |   return gcd in eax\n    \n    ret\n',
    array_sum: 'array_sum:\n    ; args: rdi = pointer, esi = n   |   return sum in eax\n    ; element i is at [rdi + i*4]\n    \n    ret\n',
    strlen_: 'strlen_:\n    ; arg: rdi = pointer to string   |   return length in eax\n    ; load a byte with: movzx ecx, byte [rdi + rax]\n    \n    ret\n'
  };

  ASM.solutions.x64 = {
    ds_bsearch:
      'bsearch:\n    xor  ecx, ecx\n    mov  ebx, esi\n    dec  ebx\n.loop:\n    cmp  ecx, ebx\n    jg   .nf\n    mov  eax, ecx\n    add  eax, ebx\n    shr  eax, 1\n    mov  esi, [rdi + rax*4]\n    cmp  esi, edx\n    je   .done\n    jl   .lo\n    mov  ebx, eax\n    dec  ebx\n    jmp  .loop\n.lo:\n    mov  ecx, eax\n    inc  ecx\n    jmp  .loop\n.nf:\n    mov  eax, -1\n.done:\n    ret\n',
    ds_reverse:
      'reverse:\n    xor  ecx, ecx\n    mov  edx, esi\n    dec  edx\n.loop:\n    cmp  ecx, edx\n    jge  .done\n    movzx eax, byte [rdi + rcx]\n    movzx ebx, byte [rdi + rdx]\n    mov  [rdi + rcx], bl\n    mov  [rdi + rdx], al\n    inc  ecx\n    dec  edx\n    jmp  .loop\n.done:\n    ret\n',
    ds_count:
      'count:\n    xor  eax, eax\n    xor  ecx, ecx\n.loop:\n    cmp  ecx, esi\n    jge  .done\n    mov  ebx, [rdi + rcx*4]\n    cmp  ebx, edx\n    jne  .skip\n    inc  eax\n.skip:\n    inc  ecx\n    jmp  .loop\n.done:\n    ret\n',
    cw_rgb565:
      'rgb565:\n    mov  eax, edi\n    shr  eax, 3\n    shl  eax, 11\n    mov  ecx, esi\n    shr  ecx, 2\n    shl  ecx, 5\n    or   eax, ecx\n    mov  ecx, edx\n    shr  ecx, 3\n    or   eax, ecx\n    ret\n',
    cw_round_pow2:
      'round_pow2:\n    mov  eax, edi\n    sub  eax, 1\n    mov  ecx, eax\n    shr  ecx, 1\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 2\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 8\n    or   eax, ecx\n    mov  ecx, eax\n    shr  ecx, 16\n    or   eax, ecx\n    add  eax, 1\n    ret\n',
    cw_avg:
      'avg:\n    mov  eax, edi\n    mov  ecx, edi\n    and  eax, esi\n    xor  ecx, esi\n    shr  ecx, 1\n    add  eax, ecx\n    ret\n',
    cw_parity:
      'parity:\n    mov  eax, edi\n    mov  ecx, eax\n    shr  ecx, 16\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 8\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 2\n    xor  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 1\n    xor  eax, ecx\n    and  eax, 1\n    ret\n',
    cw_popcount:
      'popcount:\n    mov  eax, edi\n    mov  ecx, eax\n    shr  ecx, 1\n    and  ecx, 0x55555555\n    sub  eax, ecx\n    mov  ecx, eax\n    and  eax, 0x33333333\n    shr  ecx, 2\n    and  ecx, 0x33333333\n    add  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 4\n    add  eax, ecx\n    and  eax, 0x0F0F0F0F\n    mov  ecx, eax\n    shr  ecx, 8\n    add  eax, ecx\n    mov  ecx, eax\n    shr  ecx, 16\n    add  eax, ecx\n    and  eax, 0x3F\n    ret\n',
    add:
      'add:\n' +
      '    mov  eax, edi\n' +
      '    add  eax, esi\n' +
      '    ret\n',
    max2:
      'max2:\n' +
      '    mov  eax, edi      ; eax = a\n' +
      '    cmp  edi, esi      ; compare a, b\n' +
      '    cmovl eax, esi     ; if a < b, take b\n' +
      '    ret\n',
    abs_val:
      'abs_val:\n' +
      '    mov  eax, edi\n' +
      '    cdq                ; edx = (a < 0) ? -1 : 0\n' +
      '    xor  eax, edx      ; flip bits if negative\n' +
      '    sub  eax, edx      ; add 1 if negative\n' +
      '    ret\n',
    is_even:
      'is_even:\n' +
      '    mov  eax, edi\n' +
      '    and  eax, 1        ; 1 if odd, 0 if even\n' +
      '    xor  eax, 1        ; flip -> 1 if even\n' +
      '    ret\n',
    square:
      'square:\n' +
      '    mov  eax, edi\n' +
      '    imul eax, eax\n' +
      '    ret\n',
    factorial:
      'factorial:\n' +
      '    mov  eax, 1        ; result\n' +
      '    mov  ecx, edi      ; counter = n\n' +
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
      '    xor  eax, eax      ; count = 0\n' +
      '.loop:\n' +
      '    test edi, edi\n' +
      '    jz   .done\n' +
      '    mov  ecx, edi\n' +
      '    and  ecx, 1\n' +
      '    add  eax, ecx\n' +
      '    shr  edi, 1\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    gcd:
      'gcd:\n' +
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
      '    xor  eax, eax      ; sum = 0\n' +
      '    xor  ecx, ecx      ; i = 0\n' +
      '.loop:\n' +
      '    cmp  ecx, esi\n' +
      '    jge  .done\n' +
      '    add  eax, [rdi + rcx*4]\n' +
      '    inc  ecx\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n',
    strlen_:
      'strlen_:\n' +
      '    xor  eax, eax      ; length = 0\n' +
      '.loop:\n' +
      '    movzx ecx, byte [rdi + rax]\n' +
      '    test ecx, ecx\n' +
      '    jz   .done\n' +
      '    inc  eax\n' +
      '    jmp  .loop\n' +
      '.done:\n' +
      '    ret\n'
  };

  // ---- newer exercises ----------------------------------------------
  Object.assign(ASM.starters.x64, {
    negate: 'negate:\n    ; edi = a   |   return in eax\n    \n    ret\n',
    min2: 'min2:\n    ; edi = a, esi = b   |   return in eax\n    \n    ret\n',
    clamp: 'clamp:\n    ; edi = x, esi = lo, edx = hi   |   return in eax\n    \n    ret\n',
    is_power_of_two: 'is_power_of_two:\n    ; edi = x   |   return 1/0 in eax\n    \n    ret\n',
    reverse_bits: 'reverse_bits:\n    ; edi = x   |   return reversed bits in eax\n    \n    ret\n',
    fib: 'fib:\n    ; edi = n   |   return fib(n) in eax\n    \n    ret\n',
    power: 'power:\n    ; edi = base, esi = exp   |   return in eax\n    \n    ret\n',
    array_max: 'array_max:\n    ; rdi = pointer, esi = n   |   return max in eax\n    \n    ret\n',
    to_upper: 'to_upper:\n    ; rdi = pointer to string (modify in place)\n    \n    ret\n',
    strcmp_: 'strcmp_:\n    ; rdi = a, rsi = b   |   return byte difference in eax\n    \n    ret\n',
    otp_xor: 'otp_xor:\n    ; rdi = buf, esi = n, edx = key (modify buf in place)\n    \n    ret\n',
    fnv1a: 'fnv1a:\n    ; rdi = pointer to string   |   return hash in eax\n    ; seed 0x811c9dc5, prime 0x01000193\n    \n    ret\n'
  });

  Object.assign(ASM.solutions.x64, {
    negate:
      'negate:\n    mov  eax, edi\n    neg  eax\n    ret\n',
    min2:
      'min2:\n    mov  eax, edi\n    cmp  edi, esi\n    cmovg eax, esi     ; if a > b, take b\n    ret\n',
    clamp:
      'clamp:\n    mov  eax, edi\n    cmp  eax, esi\n    cmovl eax, esi     ; x < lo -> lo\n    cmp  eax, edx\n    cmovg eax, edx     ; x > hi -> hi\n    ret\n',
    is_power_of_two:
      'is_power_of_two:\n    xor  eax, eax\n    test edi, edi\n    jz   .done         ; 0 is not a power of two\n    mov  ecx, edi\n    sub  ecx, 1\n    and  ecx, edi      ; x & (x-1)\n    sete al            ; 1 if that is zero\n.done:\n    ret\n',
    reverse_bits:
      'reverse_bits:\n    xor  eax, eax      ; r = 0\n    mov  ecx, 32       ; 32 bits\n.loop:\n    shl  eax, 1\n    mov  edx, edi\n    and  edx, 1\n    or   eax, edx\n    shr  edi, 1\n    dec  ecx\n    jnz  .loop\n    ret\n',
    fib:
      'fib:\n    xor  eax, eax      ; a = 0\n    mov  ecx, 1        ; b = 1\n.loop:\n    test edi, edi\n    jle  .done\n    mov  edx, eax\n    add  edx, ecx      ; t = a + b\n    mov  eax, ecx      ; a = b\n    mov  ecx, edx      ; b = t\n    dec  edi\n    jmp  .loop\n.done:\n    ret\n',
    power:
      'power:\n    mov  eax, 1        ; r = 1\n.loop:\n    test esi, esi\n    jle  .done\n    imul eax, edi      ; r *= base\n    dec  esi\n    jmp  .loop\n.done:\n    ret\n',
    array_max:
      'array_max:\n    mov  eax, [rdi]    ; m = a[0]\n    mov  ecx, 1        ; i = 1\n.loop:\n    cmp  ecx, esi\n    jge  .done\n    mov  edx, [rdi + rcx*4]\n    cmp  edx, eax\n    cmovg eax, edx     ; keep the larger\n    inc  ecx\n    jmp  .loop\n.done:\n    ret\n',
    to_upper:
      'to_upper:\n    mov  rcx, rdi      ; p = s\n.loop:\n    movzx eax, byte [rcx]\n    test al, al\n    jz   .done\n    cmp  al, 0x61      ; \'a\'\n    jb   .next\n    cmp  al, 0x7a      ; \'z\'\n    ja   .next\n    sub  al, 0x20      ; to uppercase\n    mov  [rcx], al\n.next:\n    inc  rcx\n    jmp  .loop\n.done:\n    ret\n',
    strcmp_:
      'strcmp_:\n.loop:\n    movzx eax, byte [rdi]\n    movzx ecx, byte [rsi]\n    cmp  al, cl\n    jne  .diff\n    test al, al\n    jz   .equal\n    inc  rdi\n    inc  rsi\n    jmp  .loop\n.diff:\n    sub  eax, ecx\n    ret\n.equal:\n    xor  eax, eax\n    ret\n',
    otp_xor:
      'otp_xor:\n    xor  ecx, ecx      ; i = 0\n.loop:\n    cmp  ecx, esi\n    jge  .done\n    movzx eax, byte [rdi + rcx]\n    xor  eax, edx      ; ^ key (low byte)\n    mov  [rdi + rcx], al\n    inc  ecx\n    jmp  .loop\n.done:\n    ret\n',
    fnv1a:
      'fnv1a:\n    mov  eax, 0x811c9dc5   ; h = 2166136261\n    mov  edx, 0x01000193   ; FNV prime\n.loop:\n    movzx ecx, byte [rdi]\n    test cl, cl\n    jz   .done\n    xor  eax, ecx          ; h ^= byte\n    imul eax, edx          ; h *= prime\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n'
  });

  // ---- calling-convention exercises (x64) ---------------------------
  Object.assign(ASM.starters.x64, {
    cc_win64: 'sum4:\n    ; Microsoft x64: ecx, edx, r8d, r9d   |   return in eax\n    \n    ret\n'
  });
  Object.assign(ASM.solutions.x64, {
    cc_win64:
      'sum4:\n    mov  eax, ecx\n    add  eax, edx\n    add  eax, r8d\n    add  eax, r9d\n    ret\n'
  });

  // ---- crypto exercises (x64) ---------------------------------------
  Object.assign(ASM.starters.x64, {
    caesar: 'caesar:\n    ; rdi = string, esi = shift (0..25) — modify in place\n    \n    ret\n',
    rot13: 'rot13:\n    ; rdi = string — modify in place\n    \n    ret\n',
    subst: 'subst:\n    ; rdi = string, rsi = 26-byte table for a..z — modify in place\n    \n    ret\n',
    vigenere: 'vigenere:\n    ; rdi = string (a..z), rsi = key (a..z, repeats) — modify in place\n    \n    ret\n',
    xor_repeat: 'xor_repeat:\n    ; rdi = buf, esi = n, rdx = key, ecx = klen — modify buf in place\n    \n    ret\n',
    djb2: 'djb2:\n    ; rdi = string — return hash in eax\n    \n    ret\n',
    adler32: 'adler32:\n    ; rdi = string — return checksum in eax\n    \n    ret\n',
    crc32: 'crc32:\n    ; rdi = string — return CRC-32 in eax\n    \n    ret\n'
  });
  Object.assign(ASM.solutions.x64, {
    caesar:
      'caesar:\n    mov  ecx, esi          ; shift\n.loop:\n    movzx eax, byte [rdi]\n    test al, al\n    jz   .done\n    cmp  al, 0x61          ; \'a\'\n    jb   .upper\n    cmp  al, 0x7a          ; \'z\'\n    ja   .next\n    sub  al, 0x61\n    add  al, cl\n    cmp  al, 26\n    jb   .lst\n    sub  al, 26\n.lst:\n    add  al, 0x61\n    mov  [rdi], al\n    jmp  .next\n.upper:\n    cmp  al, 0x41          ; \'A\'\n    jb   .next\n    cmp  al, 0x5a          ; \'Z\'\n    ja   .next\n    sub  al, 0x41\n    add  al, cl\n    cmp  al, 26\n    jb   .ust\n    sub  al, 26\n.ust:\n    add  al, 0x41\n    mov  [rdi], al\n.next:\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    rot13:
      'rot13:\n.loop:\n    movzx eax, byte [rdi]\n    test al, al\n    jz   .done\n    cmp  al, 0x61\n    jb   .up\n    cmp  al, 0x7a\n    ja   .next\n    sub  al, 0x61\n    add  al, 13\n    cmp  al, 26\n    jb   .ls\n    sub  al, 26\n.ls:\n    add  al, 0x61\n    mov  [rdi], al\n    jmp  .next\n.up:\n    cmp  al, 0x41\n    jb   .next\n    cmp  al, 0x5a\n    ja   .next\n    sub  al, 0x41\n    add  al, 13\n    cmp  al, 26\n    jb   .us\n    sub  al, 26\n.us:\n    add  al, 0x41\n    mov  [rdi], al\n.next:\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    subst:
      'subst:\n.loop:\n    movzx eax, byte [rdi]\n    test al, al\n    jz   .done\n    cmp  al, 0x61\n    jb   .next\n    cmp  al, 0x7a\n    ja   .next\n    sub  eax, 0x61\n    movzx eax, byte [rsi + rax]   ; table[c-\'a\']\n    mov  [rdi], al\n.next:\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    vigenere:
      'vigenere:\n    xor  ecx, ecx          ; ki = 0\n.loop:\n    movzx eax, byte [rdi]\n    test al, al\n    jz   .done\n    movzx edx, byte [rsi + rcx]   ; key[ki]\n    sub  al, 0x61\n    sub  dl, 0x61\n    add  al, dl\n    cmp  al, 26\n    jb   .st\n    sub  al, 26\n.st:\n    add  al, 0x61\n    mov  [rdi], al\n    inc  rcx\n    movzx edx, byte [rsi + rcx]\n    test dl, dl\n    jnz  .noreset\n    xor  ecx, ecx          ; wrap key index\n.noreset:\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    xor_repeat:
      'xor_repeat:\n    xor  r8d, r8d          ; i = 0\n    xor  r9d, r9d          ; ki = 0\n.loop:\n    cmp  r8d, esi\n    jge  .done\n    movzx eax, byte [rdx + r9]    ; key[ki]\n    xor  [rdi + r8], al           ; buf[i] ^= key[ki]\n    inc  r9d\n    cmp  r9d, ecx\n    jne  .noreset\n    xor  r9d, r9d\n.noreset:\n    inc  r8d\n    jmp  .loop\n.done:\n    ret\n',
    djb2:
      'djb2:\n    mov  eax, 5381\n.loop:\n    movzx ecx, byte [rdi]\n    test cl, cl\n    jz   .done\n    mov  edx, eax\n    shl  edx, 5\n    add  edx, eax          ; h*33 = (h<<5)+h\n    add  edx, ecx          ; + byte\n    mov  eax, edx\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    adler32:
      'adler32:\n    mov  eax, 1            ; a\n    xor  edx, edx          ; b\n.loop:\n    movzx ecx, byte [rdi]\n    test cl, cl\n    jz   .done\n    add  eax, ecx\n    cmp  eax, 65521\n    jb   .aok\n    sub  eax, 65521\n.aok:\n    add  edx, eax\n    cmp  edx, 65521\n    jb   .bok\n    sub  edx, 65521\n.bok:\n    inc  rdi\n    jmp  .loop\n.done:\n    shl  edx, 16\n    or   eax, edx          ; (b<<16) | a\n    ret\n',
    crc32:
      'crc32:\n    mov  eax, 0xFFFFFFFF\n.byte:\n    movzx ecx, byte [rdi]\n    test cl, cl\n    jz   .done\n    xor  eax, ecx\n    mov  edx, 8\n.bit:\n    test eax, 1\n    jz   .sh\n    shr  eax, 1\n    xor  eax, 0xEDB88320\n    jmp  .bn\n.sh:\n    shr  eax, 1\n.bn:\n    dec  edx\n    jnz  .bit\n    inc  rdi\n    jmp  .byte\n.done:\n    not  eax\n    ret\n'
  });

  // ---- advanced crypto / encoding / number theory (x64) -------------
  Object.assign(ASM.starters.x64, {
    hex_encode: 'hex_encode:\n    ; rdi=in, esi=n, rdx=out (2*n bytes)\n    \n    ret\n',
    base64_encode: 'base64_encode:\n    ; rdi=in, esi=n, rdx=out, rcx=alphabet[64]\n    \n    ret\n',
    affine: 'affine:\n    ; rdi=s, esi=a, edx=b — modify in place\n    \n    ret\n',
    tea: 'tea_encrypt:\n    ; rdi=v[2], rsi=key[4] — encrypt block in place\n    \n    ret\n',
    rc4: 'rc4:\n    ; rdi=key, esi=klen, rdx=buf, ecx=n, r8=S[256] scratch\n    \n    ret\n',
    lcg: 'lcg:\n    ; edi=x — return next state in eax\n    \n    ret\n',
    modpow: 'modpow:\n    ; edi=base, esi=exp, edx=mod — return in eax\n    \n    ret\n'
  });
  Object.assign(ASM.solutions.x64, {
    hex_encode:
      'hex_encode:\n    xor  ecx, ecx                ; i = 0\n.loop:\n    cmp  ecx, esi\n    jge  .done\n    movzx eax, byte [rdi + rcx]   ; in[i]\n    mov  r9d, eax\n    shr  r9d, 4                  ; hi nibble\n    and  eax, 0x0F               ; lo nibble\n    mov  r8d, r9d\n    add  r8d, 0x30\n    cmp  r9d, 10\n    jb   .hi\n    add  r8d, 39                 ; \'a\'-10\n.hi:\n    mov  [rdx + rcx*2], r8b\n    mov  r8d, eax\n    add  r8d, 0x30\n    cmp  eax, 10\n    jb   .lo\n    add  r8d, 39\n.lo:\n    mov  [rdx + rcx*2 + 1], r8b\n    inc  ecx\n    jmp  .loop\n.done:\n    ret\n',
    base64_encode:
      'base64_encode:\n    xor  r10d, r10d              ; i (input)\n    xor  r11d, r11d              ; o (output)\n.loop:\n    cmp  r10d, esi\n    jge  .done\n    mov  r8d, esi\n    sub  r8d, r10d               ; rem = n - i\n    movzx eax, byte [rdi + r10]\n    shl  eax, 16\n    cmp  r8d, 2\n    jl   .emit\n    movzx r9d, byte [rdi + r10 + 1]\n    shl  r9d, 8\n    or   eax, r9d\n    cmp  r8d, 3\n    jl   .emit\n    movzx r9d, byte [rdi + r10 + 2]\n    or   eax, r9d\n.emit:\n    mov  r9d, eax\n    shr  r9d, 18\n    and  r9d, 63\n    movzx r9d, byte [rcx + r9]\n    mov  [rdx + r11], r9b\n    mov  r9d, eax\n    shr  r9d, 12\n    and  r9d, 63\n    movzx r9d, byte [rcx + r9]\n    mov  [rdx + r11 + 1], r9b\n    cmp  r8d, 2\n    jl   .c2pad\n    mov  r9d, eax\n    shr  r9d, 6\n    and  r9d, 63\n    movzx r9d, byte [rcx + r9]\n    mov  [rdx + r11 + 2], r9b\n    jmp  .c3\n.c2pad:\n    mov  byte [rdx + r11 + 2], 0x3D   ; \'=\'\n.c3:\n    cmp  r8d, 3\n    jl   .c3pad\n    mov  r9d, eax\n    and  r9d, 63\n    movzx r9d, byte [rcx + r9]\n    mov  [rdx + r11 + 3], r9b\n    jmp  .adv\n.c3pad:\n    mov  byte [rdx + r11 + 3], 0x3D\n.adv:\n    add  r10d, 3\n    add  r11d, 4\n    jmp  .loop\n.done:\n    ret\n',
    affine:
      'affine:\n.loop:\n    movzx eax, byte [rdi]\n    test al, al\n    jz   .done\n    cmp  al, 0x61\n    jb   .next\n    cmp  al, 0x7a\n    ja   .next\n    sub  eax, 0x61               ; x = c - \'a\'\n    imul eax, esi                ; a*x\n    add  eax, edx                ; + b\n.mod:\n    cmp  eax, 26\n    jb   .modd\n    sub  eax, 26\n    jmp  .mod\n.modd:\n    add  eax, 0x61\n    mov  [rdi], al\n.next:\n    inc  rdi\n    jmp  .loop\n.done:\n    ret\n',
    tea:
      'tea_encrypt:\n    mov  eax, [rdi]              ; v0\n    mov  ebx, [rdi + 4]          ; v1\n    xor  ecx, ecx                ; sum = 0\n    mov  r10d, 32                ; rounds\n    mov  r12d, [rsi]             ; k0\n    mov  r13d, [rsi + 4]         ; k1\n    mov  r14d, [rsi + 8]         ; k2\n    mov  r15d, [rsi + 12]        ; k3\n.round:\n    add  ecx, 0x9E3779B9         ; sum += delta\n    mov  r8d, ebx\n    shl  r8d, 4\n    add  r8d, r12d               ; (v1<<4)+k0\n    mov  r9d, ebx\n    add  r9d, ecx                ; v1+sum\n    xor  r8d, r9d\n    mov  r9d, ebx\n    shr  r9d, 5\n    add  r9d, r13d               ; (v1>>5)+k1\n    xor  r8d, r9d\n    add  eax, r8d                ; v0 +=\n    mov  r8d, eax\n    shl  r8d, 4\n    add  r8d, r14d               ; (v0<<4)+k2\n    mov  r9d, eax\n    add  r9d, ecx                ; v0+sum\n    xor  r8d, r9d\n    mov  r9d, eax\n    shr  r9d, 5\n    add  r9d, r15d               ; (v0>>5)+k3\n    xor  r8d, r9d\n    add  ebx, r8d                ; v1 +=\n    dec  r10d\n    jnz  .round\n    mov  [rdi], eax\n    mov  [rdi + 4], ebx\n    ret\n',
    rc4:
      'rc4:\n    xor  eax, eax\n.init:\n    mov  [r8 + rax], al          ; S[i] = i\n    inc  eax\n    cmp  eax, 256\n    jb   .init\n    xor  eax, eax                ; i\n    xor  r9d, r9d                ; j\n    xor  r10d, r10d              ; ki\n.ksa:\n    movzx r11d, byte [r8 + rax]  ; S[i]\n    add  r9d, r11d\n    movzx ebx, byte [rdi + r10]  ; key[ki]\n    add  r9d, ebx\n    and  r9d, 255                ; j &= 255\n    movzx ebx, byte [r8 + r9]    ; S[j]\n    mov  [r8 + rax], bl          ; S[i] = S[j]\n    mov  [r8 + r9], r11b         ; S[j] = old S[i]\n    inc  r10d\n    cmp  r10d, esi\n    jne  .kski\n    xor  r10d, r10d              ; ki wraps at klen\n.kski:\n    inc  eax\n    cmp  eax, 256\n    jb   .ksa\n    xor  eax, eax                ; i\n    xor  r9d, r9d                ; j\n    xor  r10d, r10d              ; k (buf index)\n.prga:\n    cmp  r10d, ecx\n    jge  .done\n    inc  eax\n    and  eax, 255                ; i = (i+1) & 255\n    movzx r11d, byte [r8 + rax]  ; S[i]\n    add  r9d, r11d\n    and  r9d, 255                ; j = (j+S[i]) & 255\n    movzx ebx, byte [r8 + r9]    ; S[j]\n    mov  [r8 + rax], bl          ; swap S[i],S[j]\n    mov  [r8 + r9], r11b\n    add  r11d, ebx               ; S[i]+S[j]\n    and  r11d, 255\n    movzx r11d, byte [r8 + r11]  ; keystream byte\n    movzx ebx, byte [rdx + r10]  ; buf[k]\n    xor  ebx, r11d\n    mov  [rdx + r10], bl\n    inc  r10d\n    jmp  .prga\n.done:\n    ret\n',
    lcg:
      'lcg:\n    imul eax, edi, 1664525\n    add  eax, 1013904223\n    ret\n',
    modpow:
      'modpow:\n    mov  r8d, edx                ; m\n    mov  eax, edi\n    xor  edx, edx\n    div  r8d                     ; edx = base % m\n    mov  r9d, edx                ; b\n    mov  r10d, 1                 ; result\n.loop:\n    test esi, esi\n    jz   .done\n    test esi, 1\n    jz   .sq\n    mov  eax, r10d\n    mul  r9d                     ; edx:eax = result * b\n    div  r8d                     ; edx = (result*b) % m\n    mov  r10d, edx\n.sq:\n    mov  eax, r9d\n    mul  r9d                     ; edx:eax = b*b\n    div  r8d                     ; edx = (b*b) % m\n    mov  r9d, edx\n    shr  esi, 1\n    jmp  .loop\n.done:\n    mov  eax, r10d\n    ret\n'
  });
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
