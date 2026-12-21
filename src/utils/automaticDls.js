// ICC Standard Edition, handbook 2009–10 p196, resources in tenths of percent.
// Rows descending from 60 legal balls to zero. No interpolation.
const rows=`321 316 308 298 283 261 228 179 114 47
317 311 304 294 279 258 226 177 114 47
312 307 300 290 276 255 223 176 113 47
307 302 296 286 272 252 221 175 113 47
303 298 291 282 268 249 219 174 113 47
298 293 287 278 265 245 217 172 112 47
293 289 282 274 261 242 214 171 112 47
288 284 278 269 257 239 212 170 111 47
283 279 273 265 253 236 209 168 111 47
279 275 269 261 250 233 207 167 111 47
274 270 264 257 246 229 204 165 110 47
269 265 260 253 242 226 202 164 110 47
264 260 255 248 238 223 199 162 109 47
259 256 251 244 234 219 196 160 109 47
254 251 246 240 230 216 194 159 108 47
249 246 241 235 226 212 191 157 107 47
244 241 237 231 222 209 188 155 107 47
239 236 232 226 218 205 185 153 106 47
234 231 227 222 214 201 182 152 105 47
229 226 223 217 209 198 179 150 105 47
224 221 218 213 205 194 176 148 104 47
219 216 213 208 201 190 173 146 103 47
214 211 208 203 197 186 170 144 102 47
208 206 203 199 192 182 167 141 101 47
203 201 198 194 188 178 164 139 101 46
198 196 193 189 183 174 160 137 100 46
193 191 188 185 179 170 157 135 98 46
188 186 183 180 174 166 154 132 97 46
182 181 178 175 170 162 150 130 96 46
177 175 173 170 165 158 147 127 95 46
172 170 168 165 161 154 143 125 94 46
166 165 163 160 156 150 139 122 92 46
161 160 158 155 151 145 136 119 91 46
156 154 153 150 147 141 132 116 89 46
150 149 147 145 142 136 128 113 88 45
145 144 142 140 137 132 124 110 86 45
139 138 137 135 132 127 120 107 84 45
134 133 132 130 127 123 116 104 83 45
128 127 126 125 122 118 112 101 81 44
123 122 121 119 117 113 108 97 79 44
117 116 115 114 112 109 103 94 77 43
111 111 110 109 107 104 99 90 74 43
106 105 104 103 102 99 95 87 72 42
100 100 99 98 96 94 90 83 69 42
94 94 93 93 91 89 85 79 67 41
89 88 88 87 86 84 81 75 64 40
83 83 82 82 80 79 76 71 61 39
77 77 77 76 75 74 71 67 58 38
72 71 71 70 70 68 66 62 55 37
66 65 65 65 64 63 61 58 51 36
60 60 59 59 59 58 56 53 48 34
54 54 54 53 53 52 51 49 44 32
48 48 48 48 47 47 46 44 40 30
42 42 42 42 42 41 40 39 36 28
36 36 36 36 36 35 35 34 32 25
30 30 30 30 30 30 29 29 27 22
24 24 24 24 24 24 24 23 22 19
18 18 18 18 18 18 18 18 17 15
12 12 12 12 12 12 12 12 12 11
6 6 6 6 6 6 6 6 6 6
0 0 0 0 0 0 0 0 0 0`.split('\n').map(r=>r.split(' ').map(Number));
export function resource(balls,wickets){if(!Number.isInteger(balls)||balls<0||balls>60||!Number.isInteger(wickets)||wickets<0||wickets>10)throw Error('Standard Edition supported for up to 10 six-ball overs.');return wickets===10?0:rows[60-balls][wickets];}
export function dlsMinimumOvers(chase){return chase.dlsMinimumOvers ?? Math.min(5, Math.floor((chase.dls?.originalMaxBalls ?? chase.maxBalls)/chase.ballsPerOver));}
export function automaticDls(first,chase,allocation=chase?.maxBalls){
 if(!first||!chase||first.ballsPerOver!==6||chase.ballsPerOver!==6)throw Error('Available during a regular six-ball-over chase.');
 if(first.legalBalls!==first.maxBalls&&first.endReason!=='all-out')throw Error('First innings interruption is not supported.');
 if(chase.dls&&!Number.isInteger(chase.dls.resourceUnits))throw Error('Previous manual DLS revision has no resource history.');
 if(chase.dls?.kind==='abandoned')return {par:chase.dls.parScore,margin:chase.runs-chase.dls.parScore,target:chase.target,eligible:false,resourceUnits:chase.dls.resourceUnits};
 const r1=resource(first.maxBalls,0), r2=chase.dls?.resourceUnits??resource(chase.maxBalls,0);
 if(!r1||r2>r1||!Number.isInteger(allocation)||allocation<chase.legalBalls||allocation>chase.maxBalls)throw Error('Unsupported resource allocation.');
 const remaining=chase.endReason === "all-out" ? 0 : resource(chase.maxBalls-chase.legalBalls,chase.wickets);
 const consumed=r2-remaining;
 const revised=consumed+resource(allocation-chase.legalBalls,chase.wickets);
 if(consumed<0||revised>r1)throw Error('Invalid resource history.');
 const par=Math.floor(first.runs*consumed/r1);
 return {par,margin:chase.runs-par,target:Math.floor(first.runs*revised/r1)+1,resourceUnits:revised,eligible:chase.status!=="completed"&&chase.legalBalls>=dlsMinimumOvers(chase)*chase.ballsPerOver};
}
