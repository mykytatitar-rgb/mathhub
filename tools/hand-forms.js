/* Середні знаки з почерку репетитора для tools/hand-test.js: знак, далі точки x, y; літера — число від −½ до ½. */
'use strict';
function form(s) { return { c: s[0], f: s.slice(1).split('').map(function (c) { var q = c.charCodeAt(0); return (q - (q > 92 ? 36 : 35)) / 88 - 0.5; }) }; }
module.exports = {
  1: [
    "-|8z:x<u>r?oAmCjDgFdGaI^JZKWMTNRPOQLRITFUCW@X=Y:[7]4^1`.a,c)d&e#g",
    "|O#P&P(P+P.P1P4P7P9P<P?PBPEPHPKOMOPOSOVOYO]O`ObOeOhOkNnNqNtNvNyN|",
    "(U#T%R(Q*O-N0M2L5L8K;J>JAIDIGIJIMHPHRIUIXI[I_IbJeJhKkKnLqMtNwOyP|",
    "14Y8W<T@QDMHILEPAT=X9[5`0c,g(j$i'g,e1c6a;_A]F[KYQWVV[TaRgQlOqNwL|",
    ")E#H$K&M(O+Q-S0T3U6W9W<X?YCYFZIZLZPYSYVYYX^WaVdUgTjRmQpOrMuKxIzF|",
    "2L<L7O1R,W']$b%e*f0e6c<aB^HZNWTTYP`MeIjEo@t<x9y9v=rBoHmNmTnZoaqgq",
    "3>0?-C)G'L%P%T'U+U0S5Q:O>LBIGGJHMKNPOTPYQ^TaXb]ab^g[kWoSrOuKxFzA|",
    "cZ)X'T'O(J+E/A2<78;5@2E/J,P*V)[(b)h+n.s2v8x>yDyIyOxUv[ubsgqmnrlwi",
    "0/S0M3F6@;:@5F1M-T+[)c(j*q-v3y9z@yHxOuVq]lcfh`mYpRsKuCv<v4v.s)o(j",
    "4@$='9,62482>2E4K8O=QDQJOPLUHZD`?d:g5k/l.j3h:g@fGeMdTdZcbcibobvb|",
    "s]'Z$W$S&O(K*H-D0A4?7?<@?CCGEKGOISKWM[P^S`W`]_a^eZiXmTpQsMvJyF{B|",
    "dJUGVB[=b9i6p5v8x>tDnIiNcR[WU[N`Gc@f9h2j*i&f)c0`7_?]G[NZVZ_YgYnYv",
    "5^'[%W%R'N*I-F1B5?9<>:C9H9M:R<WAXEXKXPWUWZX`Yd^fbfgcl`p[tVwRyM{H{",
    "√3Q8P9T8Y5a2h0n,u*y-x1r6m:g>a@YCSDLGFI?M9Q4W/^+d(j%q$v(v.s5o;kAfF",
    "9X(Z.X6T=OCIIBM:P2P-J-B1;64</D+L'T&]'e*k/p6r>rFpNmVi^ce]kVpOuGy@{",
    "b@YETKOQIVC[=`7d0f)d$]&V+P0K7G=CD@K>S;Z:c9k9r=xC{KzRwWqYkUeOcHeCj",
    "a=L<E?<D5K/T,[/a6c?bI`R[[UdOjGp>s5s-p'i$`%V*M0G9CBBKCTG]LdQlWs]|`",
    "yE%C+A3B:F@LAS?Y:^3a.b.c4c<dDdKdSe[edekcr_xWzO{Gz@w;s9m<gBaH]OXVT",
    "n-(.0/9/B/J/S/]/f.o-w-t.l0c3Y6Q:I?AD:I4P/V+_)g+m0q7s?tHuQtZrdplnt",
    "6f)e%a%Z'U*P.L3G8D=AC>I<O:U8[7b7i8o9u>yC{J{PyUvZr^m^gYbS`MaHcChAm",
    "8H@I;L4O.U)[&b%e)d0a7^=YDUJQPMVI]EcAj=p<v?zE{LxRuVpXjWdT^OWJRENBI",
    "ℓ9b=_BZFVJRNNRJUEYA]<`7c2e-f(d%`&[*W/T3Q9O>LCJIHNFTEYC`BfAk@q?w?|",
    "<j'k*h.d3`8[<V@RENIIMER@V<Z7`3d/i+m)r+t0v6v<uBtHsNrTqZpaogomnsmxl",
    "e6R<NBIGDK>N8P1P,L)G)A,;0662<.B+I)Q(X(`*g.m3r9u@wHxOwVv_tfrloskyg",
    "p?;@C@J?R?Z?c>k=s:y7w6p5h6`6X8P:H=A@:D3I-O(V$_$e'i-j5h<dC^HWMPPIR",
    "gN2S,Y(`)a0]7W<P=J9J2N,T*Z,`2c:eBeKfSe]deam]tVxNzFz?w<q<k?eE`LZSU",
    "h6#7*81898@8G9O9V8_8f8m8t9t:n=g?`BXERILNFS@Y=`<e?hEjLkTk[lckkjrhy",
    "B<.<8<B;L9V8`5j2t/w.p0g3]6S;J@AE9K1R*X)Z.X6V=WB]DeFmJpQoZicbjXoPr",
    "RA3C<DEDOCXCbBl@u=z:s:i;`<V=L@CC;H2M+T%]%a,a5^>XFSNMUG]DcIfQgZfdf",
    "m)8*?+F,N,V,_,g-k/i2d5]9T=MAGFCIDKHMNNSQSUMYF^?c8h3m1q5t<tCuKvRvX",
    "δEMFSCZ?b;h8o5u5x9x?tFpLkRgWa[Z]SYMTHMEFB??9<5772<-C*J'R&Z%b%j%q&",
    "u)A(E'J&P&V'])b.e3e9c>_CZGVKQNLQFTAU=T<S>QCPIQPRUUZZ_`afblar_w[|X",
    "w-).1/:0C1L3U4_5h7q:u>sAmCdFZHQJHL@N9P:R@TITSV[Xb]c`ZcQeIh@j7n/s'",
    ">(0+2034496=8A:E<I>N?SAXC_DdEjGpIuKyNySvWq[l_gbbd[fViPjJlDn?o9p3q",
    "Σm$l%f)`,Y0S5M9G>BC?H@KDLJLQKWKZLZOWSRWL]FbAg<l6q3w3z9{@zGxNwUu]t",
    "V8*:.<3=9>>?D@JAOBUC[EaEgGlHrJvLxOxQtToVjWdX_ZX[R]M^G_Aa<b6c1e+g'",
    "N1{4y6r8k:d<]>UANCGE@H:J8L;L?MDMKMRLZMaNfQgTdW`ZX]Q_JaCc<e5g.j(n#",
    "M'o&u)v/q5i9a>XCOGGJ@M<M;L?KEJNKTPTURZNbIhAm9s2v.x,w1u:sCrLqVo`nj"
  ].map(form),
  2: [
    "+W#W(W.V4U:T@SFRLQRPXO_NeLkKpJvI|iNgMdMaN]NYOUPQQNQJRGSCT@U<U9V5W",
    "x;#>'A,D1F6I;K@NEPJSPUUWZZ`^eajeme4a8^<ZAWFUJROOTMYJ_HdEiBn@s=w:|",
    "fl0m)i%a%W'P+J1D8A@?H>Q=Y>c?l@tC|S^Q]O]L]J^G^E_B`@a=a;b9c6d4e2f/g",
    "7.E8CC>M9W3b-k&n(i2c<]FWQR[MgHqC|kViUfUbV^WYXVYRZN[K]G^C_?`<`8a5b",
    "=j)g*b+^,X-S/N0I1E2@3;56617-9(:$<yayeugpikkfm`nYoTpNqHrCs=t7u2v,w",
    "tZ$[)Z0W8U?RGPNMVJ^GfEnDuHzO{Wz_wc[aZ^Z[ZXZUZSZPZM[K[H[E]B]@]=^:^",
    "k;$<*=/>5>;?A?G?L?R?X?_?e?k?p?v?|`+_0Z7U=ODJJDP>V9]:b@cHcPbXab`i^",
    "qI7H2K,Q(W'^+a0a7_>YESILLEL@J>FBAa&b+a1`7_<]B[HZNYSXYW`UfTkRqPwO|",
    "TO(Q-R3S8S>SDSIRORTQZQaPfPlOqNwM|m(l&h&d'_)Z+V-Q/M1I3E5A7=99<5>1A"
  ].map(form),
  3: [
    "AL#L+J4H=FFCOAX?b<k9t6|H-M1P8S>UEWLYR[Y^a`gcnhRdQ`Q[RWSSTPULWHXDYAZ",
    "π9??BAH@O?V<]8c4i/n*s$vREQKNQLWJ_KeQgWg^edbf]-E2H:B?9@0F-P,Z,f,q,{-"
  ].map(form)
};
