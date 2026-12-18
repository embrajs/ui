const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./overlay.stage-DLRxJBwj.js","./dist-BnHyZmhg.js","./primitives-DlkneTnf.js","./focus-aria.stage-BuBpgJ7q.js","./resizable.stage-BuskqYS-.js","./scroll-area.stage-BfsD0KJw.js","./split-view.stage-itV4IBcQ.js","./tooltip.stage-DrzanDJO.js","./virtual-list.stage-BcLYrR0_.js","./virtual-tree.stage-CTOuIKPt.js","./styles-BBm9U5mh.css","./stage-CpM2rEGM.css"])))=>i.map(i=>d[i]);
(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();function e(e){return`${e.name?`${e.name} (${e.kind})`:e.kind} [${e.disposed?`disposed`:`alive`}, size=${e.size}]`}function t(n,r,i,a){a.push(`${r}${i?`└── `:`├── `}${e(n)}`);let o=`${r}${i?`    `:`│   `}`;n.createdAt&&a.push(`${o}${n.children.length>0?`│   `:`    `}${n.createdAt.split(`
`)[0].trim()}`);for(let e=0;e<n.children.length;e++)t(n.children[e],o,e===n.children.length-1,a)}function n(e,n){if(n===0)return`No leaked scopes.`;let r=[e.length===n?`Leaked ${n} scope${n===1?``:`s`}:`:`Leaked ${e.length} root scope${e.length===1?``:`s`} (${n} scopes total):`];for(let n=0;n<e.length;n++)t(e[n],``,n===e.length-1,r);return r.join(`
`)}function r(e){return[]}function i(){let e=new Set,t,i=()=>{if(t){let e=t;t=void 0,e()}},a=()=>r(e);return{leaks:a,get size(){return e.size},format:()=>n(a(),e.size),stop:i,[Symbol.dispose]:i}}var a=`v1`,o=Symbol.for(`@embra/reactivity`);function s(e,t){let n=e._h;if(t._n=null,n!==null){let e=n._p;e._n=t,t._p=e,n._p=t}else e._h=t,t._p=t}function c(e,t){let n=t._p,r=t._n;t===e._h?(e._h=r,r!==null&&(r._p=n)):(n._n=r,r===null?e._h._p=n:r._p=n),t._p=t._n=null}function l(e){let t=e._h;for(;t!==null;){let e=t._n;t._p=t._n=null,t=e}e._h=null}var u=(globalThis[o]??={})[a]??={N(){},O:null,S:{_f:0,_i:[],h:0,t:0},A:{_f:0,_i:[],h:0,t:0}},{N:d,S:f,A:p}=u;function m(e){for(let t=e.h;t<e.t;t++){let n=e._i[t];n._f&=-2177,e._i[t]=void 0}e.h=e.t=0}function h(e){let t=!(f._f&1);t&&(f._f|=1);try{let n=e();return t&&f.h<f.t&&B(0),n}catch(e){throw t&&(m(f),m(p)),e}finally{t&&(f._f&=-2)}}function g(e,t){return{_f:0,_n:null,_p:null,d:null,_s:e,o:t,_v:null}}function _(e,t){this._f=0,this._h=null,this.name=t?.name??``,this._v=e,this._e=t?.equal??null,this.get=()=>{let e=this._r.O;return e!==null&&!(this._f&1)&&(this._f&=-16401,O(this,e)),this._v},this.set=e=>{let t=this._e,n=this._v;if((t===null?n!==e&&(n===n||e===e):t===!1||x(t,n,e))&&(this._v=e,this._h!==null)){this._f&16?this._f&16384&&P(this):(this._f|=16,N(this));let e=this._r.S;!(e._f&1)&&e.h<e.t&&B(0)}}}function v(e,t){this._f=18,this._h=null,this.name=t?.name??``,this._v=void 0,this._e=t?.equal??null,this.get=()=>{let e=this._r.O;return this._f&88&&(L(this),e===null&&this._h===null&&!(this._f&1)&&w(this)),e!==null&&!(this._f&1)&&O(this,e),this._v},this._d=null,this._D=null,this._c=e}_.prototype=v.prototype={[o]:a,_r:u,get value(){return this.get()},set value(e){this.set(e)},set:d,peek(){return this._f&2&&this._f&88&&(L(this),this._h===null&&!(this._f&1)&&w(this)),this._v},update(e){this.set(e(this._v))},toJSON(e){let t=this.get();return t?.toJSON?t.toJSON(e):t},toString(){return String(this.get())},valueOf(){return this.get()},subscribe(e,t){let n=new b(e,(t?.sync?0:32)|1024);try{ie(()=>h(()=>{let e=I(this);if(!(this._f&1)){let t=g(this,n);t._v=e,n._d=n._D=t,s(this,t)}if(t?.immediate!==!1){n._f|=8;try{n._b(e)}finally{n._f&=-9,n._f&1&&R(n)}}this._f&1&&n.dispose()}))}catch(e){throw n.dispose(),e}return n.dispose},dispose(){if(!(this._f&1)){let e=this._f&2;this._f=e|1,e&&(this._D=null,k(this),this._c=null),l(this)}}};function y(e,t){this._L=e,this.get=e.get,this.set=t}y.prototype={[o]:a,get value(){return this.get()},set value(e){this.set(e)},peek(){return this._L.peek()},update(e){this.set(e(this.peek()))},toJSON(e){let t=this.get();return t?.toJSON?t.toJSON(e):t},toString(){return String(this.get())},valueOf(){return this.get()},subscribe(e,t){return this._L.subscribe(e,t)}};function b(e,t){this._f=4100|t,this._d=null,this._D=null,this._C=null,this._b=e,this.dispose=()=>{this._f&1||(this._f|=1,this._f&8||R(this))}}function x(e,t,n){let r=u.O;u.O=null;try{return!e(t,n)}finally{u.O=r}}var S=[],C=!1;function w(e){e._f&256||(e._f|=256,S.push(e),C||(C=!0,queueMicrotask(T)))}function T(){C=!1;for(let e=0;e<S.length;e++){let t=S[e];t._f&=-257;let n=E(t);n!==null&&D(n)}S.length=0}function E(e){let t=e._f;if(e._h===null&&!(t&1)){if(t&2){e._f=(t|16)&-4097;let n=e._d;return e._d=e._D=null,n}t&32768&&e._b()}return null}function D(e){let t=e,n=null;for(;t!==null||n!==null;){if(t===null){let e=n;n=e._n,e._n=null,t=e.d;continue}let e=t.d,r=t._s;if(t._p!==null){c(r,t);let i=E(r);if(i!==null){e!==null&&(t._n=n,n=t),t=i;continue}}t=e}}function O(e,t){let n=t._D;if(n!==null&&n._s===e)return;let r=t._f&512,i=n===null?t._d:n.d;if(i===null||i._s!==e){let a=e._h===null?null:e._h._p;if(a!==null&&a.o===t&&(a._f&512)===r)return;let o=i;i=g(e,t),i.d=o,n===null?t._d=i:n.d=i,s(e,i)}i._f=r,t._D=i,t._f&4&&(i._v=e._v)}function k(e){let t=e._D,n=t===null?e._d:t.d;n!==null&&(t===null?e._d=null:t.d=null,D(n))}function A(e,t){let n=!!(t&32),r=n?p:f;r._i[r.t++]=e,n&&!(r._f&1)&&(r._f|=1,queueMicrotask(V))}function j(e,t){let n=t&32?2048:128;e._f&n||(e._f|=n,A(e,t))}function M(e,t){t&129||(e._f=t|128,A(e,t))}function N(e){let t=!1;for(let n=e._h;n!==null;n=n._n){let e=n.o,r=e._f;r&2?(e._f=r|80,r&64||ee(e)):(n._f&1?n._f|=2:(n._f|=1,t=!0),M(e,r))}t&&(e._f|=16384)}function P(e){e._f&=-16385;for(let t=e._h;t!==null;t=t._n)t._f&1&&(t._f|=2)}var F=[];function ee(e){let t=e._h,n=F.length;for(;;){for(;t!==null;){let n=t.o,r=n._f;if(r&2){if(n._f=r|64,!(r&64)){let r=n._h;if(r!==null){t._n!==null&&F.push(t._n),e=n,t=r;continue}}}else r&1||j(e,r);t=t._n}if(F.length===n)return;t=F.pop(),e=t._s}}function I(e){return e._f&88&&(e._f&2?L(e):e._f&=-16401),e._v}function L(e){if(e._f&8)throw Error(`loop detected`);if(!(e._f&16)){for(let t=e._d;t!==null&&(I(t._s),!(e._f&16));t=t.d);if(!(e._f&16)){e._f&=-65;return}}let t=u.O,n=!(e._f&1024)||e._d===null;e._f|=4104;try{n?(e._f^=512,e._D=null,u.O=e):u.O=null;let t=e._c(),r=e._e,i=e._v;if(r===null?i!==t&&(i===i||t===t):r===!1||!(e._f&8192)||x(r,i,t)){e._v=t;for(let t=e._h;t!==null;t=t._n)t.o._f&2?t.o._f|=16:(t._f|=t._f&1?2:1,M(t.o,t.o._f))}}finally{e._f=(e._f|8192)&-89,u.O=t,n&&k(e)}}function te(e){let t=e._C;t!==null&&(e._C=null,ie(t))}function R(e){e._f&=-4097,e._D=null,k(e),e._b=d,te(e)}function z(e){let t=u.O;u.O=null,e._f|=8;let n=!!(e._f&1024);try{if(n){let t=e._d;t._f=0;let n=t._s._v;t._v=n,e._b(n)}else te(e),e._f&1||(e._f^=512,e._D=null,u.O=e,e._C=e._b()||null)}finally{u.O=t,e._f&=-9,e._f&1?R(e):n||k(e)}}function ne(e){for(let t=e._d;t!==null;t=t.d){let e=t._s;if(!(e._f&1)&&(I(e),t._f&1)){if(!(t._f&2))return!0;let n=e._e,r=t._v,i=e._v;if(n===null?r!==i&&(r===r||i===i):n===!1||x(n,r,i))return!0;t._f&=-4,t._v=e._v}}return!1}function B(e){let t=u.O,n=f._f&1;u.O=null,f._f|=1;try{for(;f.h<f.t||e&32&&p.h<p.t;){let e=f.h<f.t?f:p,t=e===p,n=t?e.t:0;for(;e.h<(t?n:e.t)&&e.h<e.t;){let n=e.h++,r=e._i[n];if(e._i[n]=void 0,r._f&4)r._f&=-129,!(r._f&1)&&ne(r)&&z(r);else if(r._f&=~(t?2048:128),!(r._f&1)){let e=r;e._h!==null&&I(e)}}e.h===e.t&&(e.h=e.t=0)}}catch(e){throw m(f),m(p),e}finally{u.O=t,n||(f._f&=-2),e&32&&p.h===p.t&&(p._f&=-2)}}function V(){f.h===f.t&&p.h===p.t?p._f&=-2:B(32)}function re(){V()}function ie(e){let t=u.O;u.O=null;try{return e()}finally{u.O=t}}function H(e){return e?.[o]===a}function ae(e,t){return new y(e._L??e,t)}function U(e,t){return new _(e,t)}function W(e,t){return new v(e,t)}function oe(e){return e==null?e:e._L??e}function se(e){return e==null?e:u.O===null?I(e):e.get()}function G(e,t,n){let r,i=Array.isArray(e);if(!i||e.length===1){let n=oe(i?e[0]:e);r=()=>{let e=se(n);return u.O=null,t(e)}}else if(e.length===2){let n=oe(e[0]),i=oe(e[1]);r=()=>{let e=se(n),r=se(i);return u.O=null,t(e,r)}}else{let n=e.map(oe);r=()=>{let e=[];for(let t=0;t<n.length;t++)e.push(se(n[t]));return u.O=null,t(...e)}}let a=new v(r,n);return a._f|=1024,a}function ce(e,t){let n=new b(e,t?.sync?0:32);try{h(()=>z(n))}catch(e){throw n.dispose(),e}return n.dispose}var le=Symbol.dispose??Symbol.for(`Symbol.dispose`),ue=Symbol.for(`@embra/detach`),K=e=>typeof e==`function`,de=e=>K(e)||K(e?.[le])||K(e?.dispose);function fe(e){e&&(K(e.dispose)?e.dispose():K(e)?e():K(e[le])&&e[le]())}var pe=e=>(e.f??fe)(e.v);function me(e){if(e)throw e.length===1?e[0]:AggregateError(e)}function he(e,t,n){let r=K(t?.[Symbol.iterator]),i=new e(r?n:t);return r&&i.useAll(t),i}var ge=(()=>{class e{constructor(e){this.dispose=()=>{this._d||(this._d=!0,this._c?.abort(),me(e(this)))}}get disposed(){return!!this._d}get signal(){return this._d?this._c?.signal??AbortSignal.abort():(this._c??=new AbortController).signal}[le](){this.dispose()}}return e})();function _e(e,t){e._d||me(t(e))}function q(e){if(e._d)throw ReferenceError(`disposed`)}function ve(e,t){let n=e._i;if(n){let e=n.get(t);if(e)return n.delete(t),e.u?.(),e}}function ye(e,t){let n=ve(e,t);n&&pe(n)}function be(e,t,n){let r=n.v.dispose?.[ue];if(r){let i=r(()=>{e._i?.get(t)===n&&e._i.delete(t)});if(!i)return;n.u=i}(e._i??=new Map).set(t,n)}function xe(e){let t=e._i;if(e._i=null,t){let e;for(let n of t.values())try{pe(n)}catch(t){(e??=[]).push(t)}return e}}function Se(e){let t=e._i;if(e._i=null,t){let e;for(let n=t.length-1;n>=0;n--)try{fe(t[n])}catch(t){(e??=[]).push(t)}return e}}var Ce=class extends ge{constructor(e){super(Se)}get size(){return this._i?.length??0}use(e){if(q(this),e!=null){let t,n=e.dispose?.[ue];if(n&&!n(()=>this._i===t&&t.splice(t.lastIndexOf(e),1)))return e;(t=this._i??=[]).push(e)}return e}useAll(e){q(this);for(let t of e)this.use(t)}adopt(e,t){return q(this),(this._i??=[]).push(()=>t(e)),e}flush(){_e(this,Se)}};function we(e,t){return he(Ce,e,t)}var Te=class extends ge{constructor(e){super(xe)}get size(){return this._i?.size??0}use(e,t){if(q(this),t==null)return ye(this,e),t;let n=this._i?.get(e);return(!n||n.f||n.v!==t)&&(ye(this,e),be(this,e,{v:t})),t}adopt(e,t,n){return q(this),ye(this,e),(this._i??=new Map).set(e,{v:t,f:n}),t}get(e){return this._i?.get(e)?.v}has(e){return!!this._i?.has(e)}keys(){return(this._i??[]).keys()}remove(e){return ve(this,e)?.v}flush(e){arguments.length>0?ye(this,e):_e(this,xe)}},Ee=e=>new Te(e);function De(e){let t=e._e;if(t){e._e=null;try{pe(t)}catch(e){return[e]}}}var Oe=class extends ge{constructor(e){super(De)}get size(){return+!!this._e}get current(){return this._e?.v}use(e){q(this);let t=this._e;if(e==null)return this.flush(),e;if(!t||t.f||t.v!==e){this.flush();let t={v:e},n=e.dispose?.[ue];if(n){let r=n(()=>{this._e===t&&(this._e=null)});if(!r)return e;t.u=r}this._e=t}return e}adopt(e,t){return q(this),this.flush(),this._e={v:e,f:t},e}is(e){return!!this._e&&Object.is(this._e.v,e)}remove(){let e=this._e;if(e)return this._e=null,e.u?.(),e.v}flush(){_e(this,De)}};function ke(e,t){if(de(e)){let n=new Oe(t);return n.use(e),n}return new Oe(e??t)}function Ae(e){let t=null,n=()=>{let n=e;if(!n)return;e=null;let r=t;if(t=null,r){if(K(r))r();else for(let e of r)e()}n()};return n.dispose=n,n[le]=n,n[ue]=n=>e?(t?K(t)?t=[t,n]:t.push(n):t=n,()=>{if(t===n)t=null;else{let e=t?.indexOf?.(n);e>=0&&t.splice(e,1)}}):!1,n}function je(e,t){let n=Ae(()=>clearTimeout(r)),r=setTimeout(()=>{n(),e()},t);return n}function Me(e){return typeof e?.nodeType==`number`}function Ne(e){return Me(e?.el)&&typeof e.dispose==`function`}function Pe(e){return e.nodeType===11?[...e.childNodes]:[e]}function Fe(e){for(let t of e)t.remove()}function Ie(e,t,n){let r=n??``;t[0]===`-`?e.setProperty(t,r):e[t]=r}function Le(e,t,n){n==null||n===!1?e.removeAttribute(t):e.setAttribute(t,n===!0?``:n)}function Re(e,t){let n=e.textContent;return t.subscribe(t=>{let r=t==null?``:String(t);r!==n&&(n=r,e.textContent=r)})}function ze(e,t,n){return n.subscribe(n=>{e[t]!==n&&(e[t]=n)})}function Be(e,t,n){let r=e.getAttribute(t);return n.subscribe(n=>{let i=n==null||n===!1?null:n===!0?``:String(n);i!==r&&(r=i,i===null?e.removeAttribute(t):e.setAttribute(t,i))})}function Ve(e,t,n){let r=e.style,i=t[0]===`-`?r.getPropertyValue(t).trim():r[t];return n.subscribe(e=>{let n=e??``;n!==i&&(i=n,Ie(r,t,n))})}function He(e,t){let n=!0,r=!1,i=t=>{!r&&e.value!==t&&(e.value=t)},a=t.subscribe(i,{sync:!0}),o=e.localName!==`select`,s=o?`input`:`change`,c=()=>{r||(t.set(e.value),n&&i(t.peek()))},l,u;return o&&(l=()=>{r=!0},u=()=>{r=!1,c()},e.addEventListener(`compositionstart`,l),e.addEventListener(`compositionend`,u)),e.addEventListener(s,c),()=>{n=!1,a(),e.removeEventListener(s,c),l&&(e.removeEventListener(`compositionstart`,l),e.removeEventListener(`compositionend`,u))}}function Ue(e,t){let n=!0,r=t=>{e.checked!==t&&(e.checked=t)},i=t.subscribe(r,{sync:!0}),a=()=>{t.set(e.checked),n&&r(t.peek())};return e.addEventListener(`change`,a),()=>{n=!1,i(),e.removeEventListener(`change`,a)}}function We(...e){return Ge(e)??W(()=>Ge(e,!0))}function Ge(e,t){if(typeof e==`string`)return e;if(!e||typeof e!=`object`)return``;if(H(e))return t?Ge(e.get(),!0):null;let n=``;if(Array.isArray(e))for(let r of e){let e=Ge(r,t);if(e===null)return null;e&&(n&&(n+=` `),n+=e)}else for(let r in e){let i=e[r];if(H(i)){if(!t)return null;i=i.get()}i&&(n&&(n+=` `),n+=r)}return n}var J=(e,t,n,r)=>(e.addEventListener(t,n,r),()=>e.removeEventListener(t,n,r));function Ke(e,t,n,r){H(r)?e.use(ze(t,n,r)):t[n]=r}function qe(e,t,n){if(n!=null&&n!==!1){if(Array.isArray(n))for(let r=0;r<n.length;r++)qe(e,t,n[r]);else if(H(n)){let r=document.createTextNode(``);e.use(Re(r,n)),t.append(r)}else t.append(n)}}function Je(e,t){if(typeof e!=`string`){if(e==null||e===!1)return this.disposed&&this.use(void 0),null;let t=this.use(e).el;return t.nodeType===11&&(this._f=t),t}this.disposed&&this.use(void 0);let n=document.createElement(e),r=1;if(typeof t==`object`&&t&&!(`nodeType`in t)&&!Array.isArray(t)&&!H(t)){r=2;for(let e in t){let r=t[e];if(r!==void 0&&e!==`value`&&e!==`checked`&&e!==`setup`){if(e===`attrs`)for(let e in r){let t=r[e];H(t)?this.use(Be(n,e,t)):Le(n,e,t)}else if(e===`style`)for(let e in r){let t=r[e];H(t)?this.use(Ve(n,e,t)):Ie(n.style,e,t)}else if(e===`on`)for(let e in r){let t=r[e];t!==void 0&&this.use(J(n,e,t))}else Ke(this,n,e,r)}}}if(arguments.length===r+1&&H(arguments[r]))this.use(Re(n,arguments[r]));else for(let e=r;e<arguments.length;e++)qe(this,n,arguments[e]);return r===2&&(t.value!==void 0&&Ke(this,n,`value`,t.value),t.checked!==void 0&&Ke(this,n,`checked`,t.checked),t.setup?.(n,this)),n}var Ye=(()=>{class e extends Ce{}return e.prototype.h=Je,e})();function Xe(e){return new Ye(e)}function Y(e,t){let n=Xe();try{let t=e(n),r=Ne(t),i=r?n.use(t).el:t;if(!r&&i.nodeType===11&&i!==n._f){let e=Pe(i);e.length&&n.adopt(e,Fe)}return{el:i,dispose:n.dispose}}catch(e){throw n.dispose(),e}}function Ze(e,t){if(!t)return Ae(()=>{});let n=Ne(t)?t:null,r=n?n.el:t,i=n&&r.nodeType===11?null:Pe(r);return e.nodeType===8?e.before(r):e.append(r),Ae(()=>{i&&Fe(i),fe(n)})}var Qe={},$e=[],et=e=>e!=null&&e!==!1;function tt(e,t){if(!e)return $e;let n=Ne(e),r=n?t.use(e).el:e;if(r.nodeType===11&&(n||r===t._f))return[r];let i=Pe(r);return i.length&&t.adopt(i,Fe),i}function nt(e,t,n,r){let i=document.createDocumentFragment(),a=document.createComment(``);i.append(a);let o=we(),s=o.use(ke());o.use(()=>a.remove());let c=Qe,l=null;try{o.use(e.subscribe(e=>{let r=n?n(e):e;if(r===c||Object.is(r,c)){l?.set(e);return}l=null,c=Qe,s.flush();let i=typeof t==`function`?t:r!=null&&Object.hasOwn(t,r)?t[r]:void 0;if(i){let t=Xe();try{let o=n&&r!==!1?t.use(U(e)):null,u=tt(i(t,n?o:e),t);u.length&&a.before(...u),s.use(t),l=o,c=r}catch(e){throw t.dispose(),e}}else c=r}))}catch(e){throw o.dispose(),e}return{el:i,dispose:o.dispose}}function rt(e,t,n){return nt(e,{true:t,false:n},et)}function it(e,t,n){return nt(e,n??t,n===void 0?void 0:e=>e==null?e:e[t])}function X(e,t,n){let r=document.createDocumentFragment(),i=document.createComment(``);r.append(i);let a=we(),o=a.use(Ee());a.use(()=>i.remove());let s=0;try{a.use(e.subscribe(e=>{let r=[],a=++s,c=o.size;try{for(let i of e){let e=r.length,s=t(i),c=o.get(s);if(c)c._g=a,c._i.set(i),c._x.set(e);else{let t=Xe();try{let r=t.use(U(i)),l=t.use(U(e)),u=tt(n(t,r,l),t);c=o.use(s,{_i:r,_x:l,_n:u,_g:a,dispose:t.dispose})}catch(e){throw t.dispose(),e}}r.push(c)}}catch(e){for(let e of o.keys())c--<=0&&o.flush(e);throw e}if(o.size>r.length)for(let e of o.keys())o.get(e)._g!==a&&o.flush(e);let l=i.parentNode,u=l?.isConnected&&typeof l.moveBefore==`function`,d=i;for(let e=r.length-1;e>=0;e--){let t=r[e]._n;for(let e=t.length-1;e>=0;e--){let n=t[e];n.nextSibling!==d&&(u&&n.parentNode===l?l.moveBefore(n,d):d.before(n)),d=n}}}))}catch(e){throw a.dispose(),e}return{el:r,dispose:a.dispose}}function Z(e,t){let n=document.createElement(e),r=1;if(typeof t==`object`&&t&&!(`nodeType`in t)){r=2;for(let e in t){let r=t[e];if(r!==void 0&&e!==`value`&&e!==`checked`){if(e===`attrs`)for(let e in r)Le(n,e,r[e]);else if(e===`style`)for(let e in r)Ie(n.style,e,r[e]);else n[e]=r}}}for(let e=r;e<arguments.length;e++){let t=arguments[e];t!=null&&t!==!1&&n.append(t)}return r===2&&(t.value!==void 0&&(n.value=t.value),t.checked!==void 0&&(n.checked=t.checked)),n}var at;function ot(e,t,n){let r=n?.box??`content-box`,i=at??=Object.create(null),a=i[r];if(!a){let e=new WeakMap;a={_o:new ResizeObserver(t=>{for(let n of t){let t=e.get(n.target);if(!t)continue;t._l=n;let r=t._b;if(r.length===1)r[0](n);else for(let e of[...r])e(n)}}),_m:e,_c:0},i[r]=a}let o=t,s=a._m.get(e);if(!s)s={_b:[t],_l:void 0},a._m.set(e,s),a._c++,a._o.observe(e,n);else{o=e=>{o&&t(e)},s._b.push(o);let e=s._l;e&&queueMicrotask(()=>o?.(e))}return()=>{if(!o)return;let t=s._b;t.splice(t.indexOf(o),1),o=void 0,t.length===0&&(a._m.delete(e),a._o.unobserve(e),--a._c===0&&(a._o.disconnect(),delete i[r]))}}function st(e,t){let n=null,r=!1,i=J(e,`pointerdown`,i=>{let a=i;if(t.onStart?.(a)===!1||r)return;n?.();let{pointerId:o,buttons:s}=a,c=e;try{e.setPointerCapture(o)}catch{c=e.ownerDocument.defaultView??window}let l=c!==e,u=()=>{if(n=null,f(),p(),m(),h?.(),!l)try{e.releasePointerCapture(o)}catch{}},d=e=>{let n=e;n.pointerId===o&&(n.type===`pointermove`&&n.buttons===s?t.onMove(n):(u(),t.onEnd?.(n)))},f=J(c,`pointermove`,d,l),p=J(c,`pointerup`,d,l),m=J(c,`pointercancel`,d,l),h=l?null:J(e,`lostpointercapture`,d);n=u});return()=>{r=!0,i(),n?.()}}var ct=Symbol.for(`@embra/stage/bridge`);function lt(e){let t=e,n=t[ct];return n||(n=new Map,t[ct]=n),n}function ut(e,t,n=window){let r=lt(n);return r.set(e,t),()=>{r.get(e)===t&&r.delete(e)}}function dt(e,t=window){if(!e)return{ok:!1,reason:`Embedded canvas is missing frame bridge token.`};try{let n=t.parent;if(!n||n===t)return{ok:!1,reason:`Embedded canvas has no parent window host.`};let r=n[ct];if(!r)return{ok:!1,reason:`Same-origin stage host bridge not found on parent window.`};let i=r.get(e);return i?{ok:!0,channel:i}:{ok:!1,reason:`Stage host bridge channel "${e}" is inactive or expired.`}}catch(e){return{ok:!1,reason:`Cannot access parent stage host bridge: ${e instanceof Error?e.message:String(e)}`}}}var ft={text(e){return{kind:`text`,initial:e}},bool(e){return{kind:`bool`,initial:e}},number(e,t){return{kind:`number`,initial:e,...t?.min===void 0?{}:{min:t.min},...t?.max===void 0?{}:{max:t.max},...t?.step===void 0?{}:{step:t.step}}},select(e,t){return{kind:`select`,options:e,initial:t}}};function pt(e){if(typeof e!=`object`||!e)return!1;let t=e.kind;return t===`text`||t===`bool`||t===`number`||t===`select`}function mt(e){let t={};for(let n of Object.keys(e))t[n]=e[n].initial;return t}function ht(e,t){switch(e.kind){case`text`:return typeof t==`string`?{ok:!0,value:t}:{ok:!1};case`bool`:return typeof t==`boolean`?{ok:!0,value:t}:{ok:!1};case`number`:return typeof t==`number`&&Number.isFinite(t)?{ok:!0,value:t}:{ok:!1};case`select`:return e.options.some(e=>Object.is(e,t))?{ok:!0,value:t}:{ok:!1}}}function gt(e,t){switch(e.kind){case`text`:return{ok:!0,value:t};case`bool`:return t===`1`||t===`true`?{ok:!0,value:!0}:t===`0`||t===`false`?{ok:!0,value:!1}:{ok:!1};case`number`:{if(t.trim()===``)return{ok:!1};let e=Number(t);return Number.isFinite(e)?{ok:!0,value:e}:{ok:!1}}case`select`:for(let n of e.options)if(String(n)===t)return{ok:!0,value:n};return{ok:!1}}}function _t(e,t){switch(e.kind){case`bool`:return t?`1`:`0`;case`text`:case`number`:case`select`:return String(t)}}function vt(e,t){let n=mt(e);if(!t)return n;for(let r of Object.keys(e)){if(!Object.hasOwn(t,r))continue;let i=ht(e[r],t[r]);i.ok&&(n[r]=i.value)}return n}function yt(e,t){let n={};for(let r of Object.keys(e)){if(!Object.hasOwn(t,r))continue;let i=ht(e[r],t[r]);i.ok&&!Object.is(i.value,e[r].initial)&&(n[r]=i.value)}return n}function bt(e,t,n){let r={},i={};for(let a of Object.keys(e)){let o=e[a],s=ht(o,Object.hasOwn(t,a)?t[a]:o.initial),c=U(s.ok?s.value:o.initial);r[a]=c,i[a]=ae(c,e=>{let t=ht(o,e);if(!t.ok)return;let r=c.get();Object.is(r,t.value)||(c.set(t.value),n?.(a,t.value))})}return{controls:i,setFromHost(t){h(()=>{for(let n of Object.keys(e)){if(!Object.hasOwn(t,n))continue;let i=ht(e[n],t[n]);i.ok&&r[n].set(i.value)}})},getValues(){let t={};for(let n of Object.keys(e))t[n]=r[n].get();return t},dispose(){for(let e of Object.keys(r))r[e].dispose()}}}function xt(e){return e}function St(e){return typeof e!=`number`||!Number.isFinite(e)||e<=0?null:Math.round(e)}function Ct(e){return e==null?{width:null,height:null}:typeof e==`number`?{width:St(e),height:null}:{width:St(e.width),height:St(e.height)}}function wt(e){if(typeof e==`number`)return Number.isFinite(e)&&e>0;if(typeof e!=`object`||!e)return!1;let t=e,n=e=>e==null||typeof e==`number`&&Number.isFinite(e)&&e>0;return n(t.width)&&n(t.height)}function Tt(e){if(!e||e.length===0)return[];let t=[],n=null;for(let r of e)Array.isArray(r)?(n=null,r.length>0&&t.push([...r])):(n||(n=[],t.push(n)),n.push(r));return t}function Et(e){if(!e)return[];let t=[],n=new Set,r=[e.start,e.center,e.end];for(let e of r)for(let r of Tt(e))for(let e of r)if(e.initial!==void 0){if(n.has(e.id))throw Error(`Duplicate stateful toolbar tool ID "${e.id}".`);n.add(e.id),t.push(e)}return t}function Dt(e,t){return e.parse?e.parse(t):typeof t==`string`?{ok:!0,value:t}:Object.is(t,e.initial)?{ok:!0,value:e.initial}:{ok:!1}}function Ot(e,t){return e.serialize?e.serialize(t):String(t)}function kt(e,t,n){let r={};for(let i of e){let e=i.initial;if(t&&Object.hasOwn(t,i.id)){let n=Dt(i,t[i.id]);n.ok&&(e=n.value)}if(n&&Object.hasOwn(n,i.id)){let t=Dt(i,n[i.id]);t.ok&&(e=t.value)}r[i.id]=e}return r}function At(e,t){let n={},r=[],i=new Map;for(let t of e)i.set(t.id,t);for(let e of Object.keys(t)){let a=i.get(e);if(!a)continue;let o=Dt(a,t[e]);o.ok?n[e]=o.value:r.push(`Invalid value "${String(t[e])}" for global "${e}".`)}return{values:n,errors:r}}function jt(e,t,n){let r={};for(let i of e){let e=Object.hasOwn(t,i.id)?t[i.id]:i.initial;if(n&&Object.hasOwn(n,i.id)){let t=Dt(i,n[i.id]);r[i.id]=t.ok?t.value:e}else r[i.id]=e}return r}var Mt=Symbol.for(`@embra/stage/definition`);function Nt(e){return function(t){let n=t.scenes,r={};for(let e of Object.keys(n)){let t=n[e];r[e]=typeof t==`function`?{name:e,controls:{},render:(...e)=>t(e[e.length-1])}:{name:e,...t.layout?{layout:t.layout}:{},...t.globals?{globals:t.globals}:{},...t.viewport===void 0?{}:{viewport:t.viewport},controls:t.controls??{},render:t.render}}let i={...t.title===void 0?{}:{title:t.title},...t.layout===void 0?{}:{layout:t.layout},...t.globals===void 0?{}:{globals:t.globals},...t.viewport===void 0?{}:{viewport:t.viewport},renderer:e,scenes:r};return Object.defineProperty(i,Mt,{value:!0,enumerable:!1}),i}}function Pt(e){return typeof e==`object`&&!!e&&Mt in e}function Ft(e,t){let n=typeof e==`object`&&e?e.default:void 0;if(!Pt(n))return{ok:!1,errors:[{source:`load`,message:`Stage module "${t}" must export a default stage created with defineStage().`}]};let r=[];n.layout!==void 0&&!It(n.layout)&&r.push({source:`load`,message:`Stage "${t}" has invalid layout "${String(n.layout)}".`}),n.viewport!==void 0&&!wt(n.viewport)&&r.push({source:`load`,message:`Stage "${t}" has invalid viewport configuration.`});let i=Object.keys(n.scenes);i.length===0&&r.push({source:`load`,message:`Stage "${t}" must define at least one scene.`});for(let e of i){e.includes(`/`)&&r.push({source:`load`,message:`Scene name "${e}" in "${t}" must not contain "/".`});let i=n.scenes[e];i.layout!==void 0&&!It(i.layout)&&r.push({source:`load`,message:`Scene "${e}" in "${t}" has invalid layout "${String(i.layout)}".`}),i.viewport!==void 0&&!wt(i.viewport)&&r.push({source:`load`,message:`Scene "${e}" in "${t}" has invalid viewport configuration.`});for(let n of Object.keys(i.controls))pt(i.controls[n])||r.push({source:`load`,message:`Control "${n}" in scene "${e}" of "${t}" is invalid.`})}return r.length>0?{ok:!1,errors:r}:{ok:!0,stage:n}}function It(e){return e===`padded`||e===`centered`||e===`fullscreen`}function Q(e,t){if(t instanceof Error)return{source:e,message:t.message||t.name||`Error`,...t.stack?{stack:t.stack}:{}};if(typeof t==`string`)return{source:e,message:t};try{return{source:e,message:JSON.stringify(t)??String(t)}}catch{return{source:e,message:String(t)}}}function Lt(e){if(!e||typeof e!=`object`)return null;let t=e;if(!t.tagName)return null;let n=t.src||t.href;return n?`Failed to load <${t.tagName.toLowerCase()}>: ${n}`:`Failed to load <${t.tagName.toLowerCase()}>`}function Rt(e=window,t){let n=e.console??console,r=[],i=new WeakSet,a=new Set,o=!1,s=(e,n,s)=>{if(o)return;if(typeof n==`object`&&n){if(i.has(n))return;i.add(n)}let c=n===void 0&&s!==void 0?{source:e,message:s}:Q(e,n),l=`${c.message}
${c.stack??``}`;a.has(l)||(a.add(l),r.push(c),t?.(c))},c=e=>{let t=e;if(t.error!==void 0&&t.error!==null){s(`error`,t.error);return}let n=Lt(e.target);n?s(`error`,void 0,n):s(`error`,void 0,t.message||`Uncaught error`)},l=e=>{s(`unhandledrejection`,e.reason)},u=n.error;return n.error=(...e)=>{u.apply(n,e);let t=e.find(e=>e instanceof Error);if(t){s(`console.error`,t);return}let r=e.map(e=>typeof e==`string`?e:Q(`console.error`,e).message).join(` `);s(`console.error`,void 0,r||`console.error`)},e.addEventListener(`error`,c,!0),e.addEventListener(`unhandledrejection`,l),{getErrors(){return r.slice()},clear(){r.length=0,a.clear()},dispose(){o||(o=!0,e.removeEventListener(`error`,c,!0),e.removeEventListener(`unhandledrejection`,l),n.error=u)}}}function zt(e){if(!e?.scopeLeaks)return`not-applicable`;let t=i(),n=we({name:`stage:probe`});try{return t.size>0?`active`:`inactive`}finally{n.dispose(),t.stop()}}function Bt(e){return{name:e.name,kind:e.kind,disposed:e.disposed,size:e.size,children:e.children.map(Bt),...e.createdAt===void 0?{}:{createdAt:e.createdAt},...e.disposedAt===void 0?{}:{disposedAt:e.disposedAt}}}function Vt(e){return e.map(Bt)}function Ht(){return new Promise(e=>{typeof requestAnimationFrame==`function`?requestAnimationFrame(()=>e()):setTimeout(e,16)})}function Ut(){return new Promise(e=>{setTimeout(()=>{setTimeout(e,0)},0)})}async function Wt(e){await e?.(),await Ht(),await Ht(),await e?.(),await Ut()}function Gt(e){return e.replace(/\\/g,`/`).replace(/^\.\//,``).replace(/^\/+|\/+$/g,``)}function Kt(e,t){let n=e.replace(/\\/g,`/`).replace(/^\.\//,``).replace(/^\/+/,``);if(t!==void 0&&t!==``){let e=Gt(t);e!==``&&n.startsWith(`${e}/`)&&(n=n.slice(e.length+1))}return n.replace(/\.stage\.(ts|tsx)$/,``)}function qt(e,t){let n=new Map;for(let r of Object.keys(e)){let i=Kt(r,t),a=n.get(i);a||(a=[],n.set(i,a)),a.push({file:r,loader:e[r]})}let r=[],i=new Map,a=[];for(let[e,t]of n)if(t.length>1)a.push({id:e,files:t.map(e=>e.file)});else{let n={id:e,file:t[0].file,loader:t[0].loader};r.push(n),i.set(e,n)}return r.sort((e,t)=>e.id.localeCompare(t.id)),{entries:r,byId:i,duplicates:a}}function Jt(e,t){return t?t.endsWith(`/`)?e.startsWith(t):e===t:!0}function Yt(e){if(!e)return null;let t=Number(e);return!Number.isFinite(t)||t<=0?null:Math.round(t)}function Xt(e){let t=new URLSearchParams(e),n=t.get(`check`)===`1`?`check`:t.get(`canvas`)===`1`?`canvas`:`shell`,r=Object.create(null),i=Object.create(null);for(let[e,n]of t.entries())e.startsWith(`g.`)&&e.length>2?r[e.slice(2)]=n:e.startsWith(`c.`)&&e.length>2&&(i[e.slice(2)]=n);return{mode:n,discover:t.get(`discover`)===`1`,embedded:t.get(`embedded`)===`1`,frame:t.get(`frame`),stage:t.get(`stage`),scene:t.get(`scene`),filter:t.get(`filter`),width:Yt(t.get(`w`)),height:Yt(t.get(`h`)),globalsRaw:r,controlsRaw:i}}function Zt(e,t){let n={};for(let r of Object.keys(e)){if(!Object.hasOwn(t,r))continue;let i=gt(e[r],t[r]);i.ok&&(n[r]=i.value)}return n}var Qt=[`canvas`,`check`,`discover`,`embedded`,`frame`,`stage`,`scene`,`filter`,`w`,`h`];function $t(e){for(let t of Qt)e.searchParams.delete(t);let t=[];for(let n of e.searchParams.keys())(n.startsWith(`c.`)||n.startsWith(`g.`))&&t.push(n);for(let n of t)e.searchParams.delete(n)}function en(e,t,n,r){if(n){if(t&&t.length>0)for(let i of t){if(!Object.hasOwn(n,i.id))continue;let t=r&&Object.hasOwn(r,i.id)?r[i.id]:i.initial;Object.is(n[i.id],t)||e.searchParams.set(`g.${i.id}`,Ot(i,n[i.id]))}else for(let t of Object.keys(n)){let r=n[t];r!==void 0&&e.searchParams.set(`g.${t}`,String(r))}}}function tn(e,t,n){if(t&&n)for(let r of Object.keys(t)){if(!Object.hasOwn(n,r))continue;let i=t[r],a=n[r];Object.is(a,i.initial)||e.searchParams.set(`c.${r}`,_t(i,a))}}function nn(e,t){let n=new URL(e);return $t(n),t.stage&&n.searchParams.set(`stage`,t.stage),t.scene&&n.searchParams.set(`scene`,t.scene),en(n,t.tools,t.globals,t.baselineGlobals),t.width&&t.width>0&&n.searchParams.set(`w`,String(Math.round(t.width))),t.height&&t.height>0&&n.searchParams.set(`h`,String(Math.round(t.height))),tn(n,t.schema,t.controls),n.toString()}function rn(e,t){let n=new URL(e);return $t(n),n.searchParams.set(`canvas`,`1`),t.stage&&n.searchParams.set(`stage`,t.stage),t.scene&&n.searchParams.set(`scene`,t.scene),en(n,t.tools,t.globals,t.baselineGlobals),tn(n,t.schema,t.controls),n.toString()}function an(e,t){let n=new URL(rn(e,t));return t.embedded&&n.searchParams.set(`embedded`,`1`),t.discover&&n.searchParams.set(`discover`,`1`),n.searchParams.set(`frame`,t.frame),n.toString()}function on(e,t,n){n.body&&(n.body.style.margin=`0`),e.style.boxSizing=`border-box`,e.style.minHeight=`100vh`,t===`fullscreen`?(e.style.padding=`0`,e.style.width=`100%`,e.style.display=`block`,e.style.alignItems=``,e.style.justifyContent=``):t===`centered`?(e.style.padding=`16px`,e.style.width=`100%`,e.style.display=`flex`,e.style.alignItems=`center`,e.style.justifyContent=`center`):(e.style.padding=`16px`,e.style.width=`100%`,e.style.display=`block`,e.style.alignItems=``,e.style.justifyContent=``)}async function sn(e,t,n,r=`padded`){let i=dt(t.frame,n);if(!i.ok)throw Error(i.reason);let a=[],o=[];for(let n of e.entries)if(Jt(n.id,t.stage))try{let e=Ft(await n.loader(),n.file);if(!e.ok){o.push({file:n.file,status:`invalid-definition`,message:e.errors.map(e=>e.message).join(`; `)});continue}let t=e.stage,i=t.layout??r,s=Object.keys(t.scenes).map(e=>{let n=t.scenes[e];return{name:e,...n.layout?{layout:n.layout}:{},controls:n.controls}});a.push({id:n.id,file:n.file,title:t.title??n.id,layout:i,scenes:s})}catch(e){let t=Q(`load`,e);o.push({file:n.file,status:`load-error`,message:t.message,...t.stack?{stack:t.stack}:{}})}i.channel.onDiscoverResult?.({stages:a,fileErrors:o})}function cn(e,t,n){let r=n.createElement(`pre`);r.setAttribute(`data-stage-error`,`true`),r.style.margin=`16px`,r.style.padding=`12px 14px`,r.style.borderRadius=`6px`,r.style.background=`#2a1210`,r.style.color=`#ffd5cc`,r.style.border=`1px solid #fb4a1b`,r.style.fontFamily=`ui-monospace, SFMono-Regular, Menlo, monospace`,r.style.fontSize=`12px`,r.style.whiteSpace=`pre-wrap`,r.textContent=t,e.textContent=``,e.appendChild(r)}async function ln(e,t,n,r,a,o){let s=t.layout??`padded`;if(r.discover){await sn(n,r,o,s);let e={list:a.list,status:async()=>({stage:r.stage,scene:null,globals:{},viewport:{width:o.innerWidth,height:o.innerHeight},mounted:!1,controls:{},errors:[],leakTracking:null,leakCount:null,leaks:null}),set:async()=>e.status(),mount:async()=>e.status(),unmount:async()=>e.status(),check:a.check};return o.__EMBRA_STAGE__=e,e}let c=o.document,l=[],u=null,d=Et(t.toolbar);if(r.embedded){let t=dt(r.frame,o);t.ok?u=t.channel:(l.push({source:`bridge`,message:t.reason}),e&&cn(e,t.reason,c))}let f,p=Rt(o,()=>{f?.()}),m=null,h=null,g=null;if(l.length===0){if(r.stage!==null){let e=n.duplicates.find(e=>e.id===r.stage);e?l.push({source:`load`,message:`Duplicate stage ID "${e.id}" from: ${e.files.join(`, `)}`}):(m=n.byId.get(r.stage)??null,m||l.push({source:`load`,message:`Stage "${r.stage}" not found.`}))}else n.entries.length>0?m=n.entries[0]:l.push({source:`load`,message:`No stages available.`})}if(m&&l.length===0)try{let e=Ft(await m.loader(),m.file);if(!e.ok)l.push(...e.errors);else{h=e.stage;let t=Object.keys(h.scenes);r.scene===null?g=h.scenes[t[0]]:(g=Object.hasOwn(h.scenes,r.scene)?h.scenes[r.scene]:null,g||l.push({source:`load`,message:`Scene "${r.scene}" not found in stage "${m.id}".`}))}}catch(e){l.push(Q(`load`,e))}let _=e;_||l.push({source:`load`,message:`Missing target container element.`});let v=kt(d,h?.globals,g?.globals),y={...v},b=U({...v}),x=o.matchMedia?.(`(prefers-color-scheme: dark)`),S=U(x?.matches?`dark`:`light`);!u&&x&&J(x,`change`,e=>{S.set(e.matches?`dark`:`light`)});let C={window:o,document:c,stage:m?.id??r.stage,scene:g?.name??r.scene,colorScheme$:S},w=new Map,T=new Map,E=async(e,t)=>{for(let n of d){let r=e[n.id];if(!t&&T.has(n.id)&&Object.is(T.get(n.id),r))continue;let i=w.get(n.id);if(i){w.delete(n.id);try{i()}catch(e){l.push(Q(`load`,e))}}if(T.set(n.id,r),n.apply)try{let e=await n.apply(r,C);typeof e==`function`&&w.set(n.id,e)}catch(e){l.push(Q(`load`,e))}}},D=!1,O=null,k=null,A=null,j=null,M=null,N=null,P=g?mt(g.controls):{},F=()=>({stage:m?.id??r.stage,scene:g?.name??r.scene,globals:{...y},viewport:{width:Math.round(o.innerWidth),height:Math.round(o.innerHeight)},mounted:D,controls:{...P},errors:[...l,...p.getErrors()],leakTracking:j,leakCount:M,leaks:N});f=()=>{u?.onStatusChange?.(F())};let ee=async()=>{if(!D&&!O&&!A&&!k)return F();try{O&&(await O.dispose(),await O.flush?.()),await Ut()}catch(e){l.push(Q(`error`,e))}finally{if(A){let e=A.leaks();M=A.size,N=Vt(e),A.stop(),A=null}O=null,k?.dispose(),k=null,D=!1,_.textContent=``,f?.()}return F()},I=async()=>{if((D||O||A)&&await ee(),!h||!g||!_||l.length>0)return l.length>0&&_&&!r.embedded&&cn(_,l.map(e=>e.message).join(`
`),c),f?.(),F();let e=g.layout??h.layout??s;on(_,e,c),p.clear();let t=zt(h.renderer.capabilities);j=t,M=null,N=null,k=bt(g.controls,P,(e,t)=>{P[e]=t,u?.onControlsFromComponent?.({[e]:t}),f?.()}),A=t===`active`?i():null;let n=null;try{O=h.renderer.mount(_,g.render,{controls:k.controls,globals$:b,colorScheme$:S}),D=!0,f?.(),await Wt(()=>O?.flush?.())}catch(e){n=e,l.push(Q(`error`,e)),D=!1}return n===null?f?.():await ee(),F()},L=async e=>(g&&(P=e===null?mt(g.controls):vt(g.controls,{...P,...e}),k&&(k.setFromHost(P),await Wt(()=>O?.flush?.())),f?.()),F()),te={setControls:L,setGlobals:async e=>{let t=At(d,e);for(let e of t.errors)l.push({source:`load`,message:e});return y=jt(d,v,t.values),b.set({...y}),await E(y,!1),D&&await Wt(()=>O?.flush?.()),f?.(),F()},setColorScheme:e=>{S.set(e)},mount:I,unmount:ee,status:async()=>F()};u&&o.addEventListener&&o.addEventListener(`resize`,()=>f?.());let R=!0,z=r.globalsRaw;if(u)try{let e=h&&m?{title:h.title??m.id,layout:h.layout??s,...h.globals?{stageGlobals:h.globals}:{},...g?.globals?{sceneGlobals:g.globals}:{},...h.viewport===void 0?{}:{stageViewport:h.viewport},...g?.viewport===void 0?{}:{sceneViewport:g.viewport},scenes:Object.keys(h.scenes).map(e=>({name:e,...h.scenes[e].layout?{layout:h.scenes[e].layout}:{},controls:h.scenes[e].controls})),activeScene:g?g.name:null,controls:g?g.controls:{}}:{title:r.stage??`Error`,layout:s,scenes:[],activeScene:null,controls:{}},t=await u.onCanvasReady?.(e,te);t?.deferMount===!0&&(R=!1),g&&t?.controls&&(P=vt(g.controls,t.controls)),t?.globals&&(z=t.globals),t?.colorScheme&&S.set(t.colorScheme)}catch(e){l.push(Q(`bridge`,e))}else if(g){let e=Zt(g.controls,r.controlsRaw);P=vt(g.controls,e)}if(l.length===0){let e=At(d,z);for(let t of e.errors)l.push({source:`load`,message:t});y=jt(d,v,e.values),b.set({...y})}if(l.length===0&&t.setup)try{await t.setup(C)}catch(e){l.push(Q(`load`,e))}l.length===0&&await E(y,!0);let ne={list:a.list,status:async()=>F(),set:L,mount:I,unmount:ee,check:a.check};return o.__EMBRA_STAGE__=ne,R&&l.length===0&&h&&g?await I():l.length>0&&(_&&!r.embedded&&cn(_,l.map(e=>e.message).join(`
`),c),f?.()),ne}var un=1e4,dn=1024,fn=768,pn=0;function mn(e){return pn+=1,`${e}-${Date.now()}-${pn}`}function hn(e,t,n){return new Promise((r,i)=>{let a=setTimeout(()=>{i(Error(`${n} timed out after ${t}ms`))},t);e.then(e=>{clearTimeout(a),r(e)},e=>{clearTimeout(a),i(e)})})}function gn(e,t,n,r){let i=e.createElement(`iframe`);return i.setAttribute(`data-stage-runner`,`true`),i.style.width=`${n}px`,i.style.height=`${r}px`,i.style.border=`0`,i.style.position=`fixed`,i.style.left=`0`,i.style.top=`0`,i.style.opacity=`0.01`,i.style.pointerEvents=`none`,i.style.zIndex=`2147483646`,i.src=t,e.body.appendChild(i),i}function _n(e,t,n,r){return{id:e.id,file:e.file,title:e.title,layout:e.layout,scenes:e.scenes.map(i=>({name:i.name,...i.layout?{layout:i.layout}:{},controls:i.controls,url:rn(t,{stage:e.id,scene:i.name,tools:n,globals:r})}))}}async function vn(e,t,n,r=e.timeoutMs??un,i=window){let a=qt(e.stages,e.root),o=Et(e.toolbar),s=[],c=[],l=i.location.href;for(let e of a.duplicates)Jt(e.id,t)&&c.push({file:e.files[0],files:e.files,status:`invalid-definition`,errors:[{source:`load`,message:`Duplicate stage ID "${e.id}" resolved from: ${e.files.join(`, `)}`}]});for(let e of a.entries){if(!Jt(e.id,t))continue;let a=mn(`discover`),u,d,f=new Promise((e,t)=>{u=()=>e(),d=t}),p=ut(a,{onDiscoverResult(e){for(let t of e.stages)s.push(_n(t,l,o,n));for(let t of e.fileErrors)c.push({file:t.file,status:t.status,errors:[{source:`load`,message:t.message,...t.stack?{stack:t.stack}:{}}]});u()}},i),m=an(l,{stage:e.id,discover:!0,frame:a}),h=gn(i.document,m,320,240);h.addEventListener(`error`,()=>{d(Error(`Failed to load discovery frame for "${e.file}"`))},{once:!0});try{await hn(f,r,`Discovery for "${e.file}"`)}catch(t){let n=Q(t instanceof Error&&t.message.includes(`timed out`)?`timeout`:`load`,t);c.push({file:e.file,status:n.source===`timeout`?`timeout`:`load-error`,errors:[n]})}finally{p(),h.remove()}}return{stages:s,fileErrors:c}}async function yn(e,t={},n=window){let r=t.timeoutMs??e.timeoutMs??un,i=Ct(e.viewport),a=t.width&&t.width>0?Math.round(t.width):i.width??dn,o=t.height&&t.height>0?Math.round(t.height):i.height??fn,s=Et(e.toolbar),c=n.location.href,{stages:l,fileErrors:u}=await vn(e,t.stage,t.globals,r,n),d=[];for(let e of l)for(let n of e.scenes){let r=`${e.id}/${n.name}`;(!t.filter||r.includes(t.filter))&&d.push({id:r,stageId:e.id,sceneName:n.name})}let f=[],p=0;for(let e of d){let i=performance.now(),l=rn(c,{stage:e.stageId,scene:e.sceneName,tools:s,globals:t.globals}),u=mn(`check`),d,m,h=new Promise((e,t)=>{d=e,m=t}),g=ut(u,{async onCanvasReady(e,n){return d(n),{...t.globals?{globals:t.globals}:{},deferMount:!0}}},n),_=an(c,{stage:e.stageId,scene:e.sceneName,tools:s,globals:t.globals,embedded:!0,frame:u}),v=gn(n.document,_,a,o);v.addEventListener(`error`,()=>{m(Error(`Failed to load scene frame for "${e.id}"`))},{once:!0});let y=`incomplete`,b=[],x=null,S=null,C=null,w=!1;try{let t=await hn(h,r,`Load "${e.id}"`),n=await hn(t.status(),r,`Status "${e.id}"`);if(n.errors.length>0)y=`load-error`,b=[...n.errors];else{w=!0,p+=1,await hn(t.mount(),r,`Mount "${e.id}"`);let n=await hn(t.unmount(),r,`Unmount "${e.id}"`);b=[...n.errors],x=n.leakTracking,S=n.leakCount,C=n.leaks;let i=x===`active`&&S!==null&&S>0;y=b.length>0||i?`fail`:x===`not-applicable`||x===`active`&&S===0?`pass`:`incomplete`}}catch(e){let t=Q(e instanceof Error&&e.message.includes(`timed out`)?`timeout`:`load`,e);b=[t],y=t.source===`timeout`?`timeout`:w?`fail`:`load-error`,S=null,C=null}finally{g(),v.remove()}f.push({id:e.id,status:y,durationMs:Math.round(performance.now()-i),url:l,viewport:{width:a,height:o},errors:b,leakTracking:x,leakCount:S,leaks:C})}let m=f.length,h=0,g=0,_=0;for(let e of f)e.status===`pass`?h+=1:e.status===`incomplete`?_+=1:g+=1;return{ok:u.length===0&&m>0&&m===p&&p===h,matched:m,executed:p,passed:h,failed:g,incomplete:_,fileErrors:u,scenes:f}}async function bn(e,t,n,r=window){let i=Ct(t.viewport),a={list:()=>vn(t,void 0,n.globals,t.timeoutMs,r),status:async()=>({stage:n.stage??null,scene:null,globals:{...n.globals},viewport:{width:n.width??i.width??dn,height:n.height??i.height??fn},mounted:!1,controls:{},errors:[],leakTracking:null,leakCount:null,leaks:null}),set:async()=>a.status(),mount:async()=>a.status(),unmount:async()=>a.status(),check:e=>yn(t,{...n,...e},r)};r.__EMBRA_STAGE__=a;let o=await yn(t,n,r),s=e??r.document.body,c=r.document.getElementById(`stage-report`);c&&c.remove();let l=r.document.createElement(`pre`);return l.id=`stage-report`,l.setAttribute(`data-stage-check`,`done`),l.textContent=JSON.stringify(o,null,2),s.appendChild(l),a}var xn=Nt({mode:`controls`,capabilities:{scopeLeaks:!0},mount(e,t,n){let r=Ze(e,t(n.controls,{globals$:n.globals$,colorScheme$:n.colorScheme$}));return{dispose(){r()},flush(){re()}}}});function Sn(e){let t=yt(e.schema,e.status.controls),n=e.status.viewport.width,r=e.status.viewport.height,i=e.width??(n>0?n:null),a=e.height??(r>0?r:null),o=nn(e.baseHref,{stage:e.stageId,scene:e.sceneName,tools:e.tools,baselineGlobals:e.baselineGlobals,globals:e.status.globals,width:i,height:a,schema:e.schema,controls:e.status.controls}),s=rn(e.baseHref,{stage:e.stageId,scene:e.sceneName,tools:e.tools,baselineGlobals:e.baselineGlobals,globals:e.status.globals,schema:e.schema,controls:e.status.controls}),c=[`Stage/Scene: ${e.stageId&&e.sceneName?`${e.stageId}/${e.sceneName}`:e.stageId??`(none)`}`,`File: ${e.file??`(unknown)`}`,`Globals: ${Object.keys(e.status.globals).length>0?JSON.stringify(e.status.globals):`{}`}`,`Viewport: ${n}x${r}`,`Mounted: ${e.status.mounted?`yes`:`no`}`,`Controls (non-default): ${Object.keys(t).length>0?JSON.stringify(t):`{}`}`,`Errors: ${e.status.errors.length}`];for(let t of e.status.errors)c.push(`  - [${t.source}] ${t.message}`);return c.push(`Leak Tracking: ${e.status.leakTracking??`pending`} | Leak Count: ${e.status.leakCount??`null`}`),c.push(`Shell URL: ${o}`),c.push(`Canvas URL: ${s}`),c.join(`
`)}var Cn={eclipse:`i-lucide-eclipse`,sun:`i-lucide-sun`,moon:`i-lucide-moon`,ban:`i-lucide-ban`,palette:`i-lucide-palette`,grid:`i-lucide-grid-2x2`,swatch:`i-lucide-swatch-book`,globe:`i-lucide-globe`,monitor:`i-lucide-monitor`,"arrow-left-right":`i-lucide-arrow-left-right`};function wn(e){if(typeof e==`function`)return e();if(typeof e==`string`){if(Object.hasOwn(Cn,e))return Z(`span`,{className:`st-icon ${Cn[e]}`,attrs:{"aria-hidden":`true`}});if(e.trimStart().startsWith(`<svg`)){let t=Z(`span`,{className:`st-icon-raw`,attrs:{"aria-hidden":`true`}});return t.innerHTML=e,t}return Z(`img`,{className:`st-icon-img`,src:e,alt:``,attrs:{"aria-hidden":`true`}})}return e.cloneNode(!0)}function Tn(e,t){return t==null?null:Ne(t)?e.h(t):Dn(t)?e.h(it(t,(e,t)=>t===null?null:wn(t))):wn(t)}function En(e){return e.icon===void 0||e.icon===null?Z(`option`,{value:e.value},e.label):Z(`option`,{value:e.value},Z(`span`,{className:`select-option-icon`,attrs:{"aria-hidden":`true`}},wn(e.icon)),Z(`span`,e.label))}function Dn(e){return typeof e==`object`&&!!e&&`get`in e}function On(e){return Dn(e)?G(e,String):String(e)}function kn(e,t,n){return e?!t||n!==void 0&&n:!1}function An(e,t){let n=t.icon!==void 0&&t.icon!==null,r=t.label!==void 0,i=kn(n,r,t.compact),a={...t.extraAttrs};return t.title===void 0?n&&r&&t.compact!==void 0&&(a.title=t.label):a.title=t.title,t.ariaLabel===void 0?n&&r&&t.compact!==void 0&&(a[`aria-label`]=t.label):a[`aria-label`]=t.ariaLabel,e.h(`button`,{type:`button`,className:Dn(i)?We(`btn`,{"btn-icon":i}):i?`btn btn-icon`:`btn`,attrs:a,on:{click:t.onClick}},Tn(e,t.icon),r?e.h(`span`,{hidden:i},t.label):null)}function jn(e,t){return e.h(`div`,{className:`segmented`,attrs:{role:`group`,"aria-label":t.ariaLabel}},...t.options.map(n=>e.h(`button`,{type:`button`,className:`btn`,attrs:{...n.title===void 0?{}:{title:n.title},"data-active":G(t.value$,e=>String(Object.is(e,n.value)))},on:{click:()=>t.onChange(n.value)}},n.label)))}function Mn(e,t){let n=G(G(t.value$,e=>t.options.findIndex(t=>Object.is(t.value,e))),e=>e>=0?String(e):`__custom__`),r=G(t.value$,e=>t.customLabel?t.customLabel(e):String(e)),i=t.icon!==void 0&&t.icon!==null,a=t.options.map((e,t)=>Z(`option`,{value:String(t)},e.label)),o=t.heading?[e.h(`option`,{value:`__custom__`,disabled:!0,hidden:!0},r),Z(`optgroup`,{attrs:{label:t.heading}},Z(`legend`,t.heading),...a)]:[e.h(`option`,{value:`__custom__`,disabled:!0,hidden:!0},r),...a];return e.h(`div`,{className:`select-wrap`,attrs:i?{"data-has-icon":`true`}:void 0},i?e.h(`span`,{className:`select-icon`,attrs:{"aria-hidden":`true`}},Tn(e,t.icon)):null,e.h(`select`,{className:`select`,attrs:{"aria-label":t.ariaLabel,title:t.ariaLabel},value:n,on:{change:e=>{let n=Number(e.currentTarget.value),r=t.options[n];r&&t.onChange(r.value)}}},...o))}function Nn(){return{button(e){return Y(t=>{let n={};return e.active!==void 0&&(n[`data-active`]=On(e.active)),An(t,{icon:e.icon,label:e.label,compact:e.compact,title:e.title,ariaLabel:e.ariaLabel,extraAttrs:n,onClick:e.onClick})})},toggle(e){return Y(t=>{let n=G(e.pressed$,String);return An(t,{icon:e.icon,label:e.label,compact:e.compact,title:e.title,ariaLabel:e.ariaLabel,extraAttrs:{"aria-pressed":n,"data-active":n},onClick:e.onToggle})})},select(e){return Y(t=>{let n=new Map;for(let t of e.options)t.icon!==void 0&&t.icon!==null&&n.set(t.value,t.icon);let r=e.icon,i=r!=null,a=n.size>0?G(e.value$,e=>n.has(e)||i):i,o=n.size>0?t.h(it(e.value$,(e,t)=>{let i=n.get(t);return i===void 0?Tn(e,r):wn(i)})):Tn(t,r),s=e.options.map(En),c=e.heading?[Z(`optgroup`,{attrs:{label:e.heading}},Z(`legend`,e.heading),...s)]:s;return t.h(`div`,{className:`select-wrap`,attrs:Dn(a)?{"data-has-icon":G(a,String)}:a?{"data-has-icon":`true`}:void 0},o===null?null:t.h(`span`,{className:`select-icon`,attrs:{"aria-hidden":`true`}},o),t.h(`select`,{className:`select`,attrs:{"aria-label":e.ariaLabel,...e.title===void 0?{}:{title:e.title}},value:e.value$,on:{change:t=>e.onChange(t.currentTarget.value)}},...c))})},segmented(e){return Y(t=>Dn(e.compact)?t.h(`div`,{className:`toolbar-control`},t.h(it(e.compact,(t,n)=>n?Mn(t,e):jn(t,e)))):e.compact?Mn(t,e):jn(t,e))},readout(e){return Y(t=>t.h(`span`,{className:`viewport-readout`},e))}}}var Pn=`@embra/stage:prefs`,Fn=0;function In(){return Fn+=1,`shell-${Date.now()}-${Fn}`}function Ln(e,t,n){return{stage:e,scene:t,globals:{...n},viewport:{width:0,height:0},mounted:!1,controls:{},errors:[],leakTracking:null,leakCount:null,leaks:null}}function Rn(e,t){return yt(e,vt(e,t))}function zn(e){let t={shellThemeMode:`system`};try{let n=e.localStorage?.getItem(Pn);if(!n)return t;let r=JSON.parse(n);return{shellThemeMode:r.shellThemeMode===`light`||r.shellThemeMode===`dark`||r.shellThemeMode===`system`?r.shellThemeMode:`system`}}catch{return t}}function Bn(e,t){try{e.localStorage?.setItem(Pn,JSON.stringify(t))}catch{}}function Vn(e,t,n,r){let i=e.toolbar??{},a=Et(i),o=new Map;for(let e of a)o.set(e.id,e);let s=n.stage&&t.byId.has(n.stage)?n.stage:t.entries[0]?.id??null,c=we({name:`stage:shell`}),l=zn(r),u=new Map;if(e.manifest)for(let n of t.entries){let t=e.manifest[n.id];t&&(t.title!==void 0||t.scenes!==void 0)&&u.set(n.id,{title:t.title??``,scenes:t.scenes??[]})}let d=Ct(e.viewport),f=n.width!==null||n.height!==null,p=At(a,n.globalsRaw).values,m=c.use(U(s)),h=c.use(U(n.scene)),g=c.use(U(d)),_=c.use(U(f?{width:n.width,height:n.height}:null)),v=c.use(W(()=>{let e=_.get();return e?e.width:g.get().width})),y=c.use(W(()=>{let e=_.get();return e?e.height:g.get().height})),b=c.use(U(void 0)),x=c.use(U(void 0)),S=c.use(G([b,x],(e,t)=>kt(a,e,t))),C=c.use(U(p)),w=c.use(G([S,C],(e,t)=>jt(a,e,t))),T=c.use(U(!0)),E=c.use(U(l.shellThemeMode)),D=c.use(U(!1)),O=r.matchMedia?.(`(prefers-color-scheme: dark)`);O&&(D.set(O.matches),c.use(J(O,`change`,e=>{D.set(e.matches)})));let k=c.use(W(()=>{let e=E.get();return e===`system`?D.get()?`dark`:`light`:e}));c.use(k.subscribe(e=>{z?.setColorScheme?.(e)},{sync:!0,immediate:!1}));let A=c.use(U(u)),j=c.use(U({})),M=c.use(U({})),N=c.use(U(Ln(s,n.scene,w.get()))),P=c.use(U(``)),F=c.use(G(N,e=>e.controls)),ee=c.use(G([m,h,S,w,j,F],(e,t,n,i,o,s)=>rn(r.location.href,{stage:e,scene:t,tools:a,baselineGlobals:n,globals:i,schema:o,controls:s}))),I=Nn(),L=new Set,te=!1,R=Object.keys(n.controlsRaw).length>0?n.controlsRaw:null,z=null,ne=null,B=In(),V=()=>{let e=N.get(),t=nn(r.location.href,{stage:m.get(),scene:h.get(),tools:a,baselineGlobals:S.get(),globals:w.get(),width:v.get(),height:y.get(),schema:j.get(),controls:e.controls});try{r.history.replaceState(null,``,t)}catch{}},re=()=>{ne?.(),z=null;let t=m.get(),n=h.get();if(!t){P.set(`about:blank`);return}let i=In();B=i,ne=ut(i,{async onCanvasReady(n,r){if(i!==B)return{};z=r,L.add(t);let a=new Map(A.get());a.set(t,{title:n.title,scenes:n.scenes.map(e=>e.name)}),A.set(a),n.activeScene&&h.set(n.activeScene),j.set(n.controls),b.set(n.stageGlobals),x.set(n.sceneGlobals),g.set(Ct(n.sceneViewport??n.stageViewport??e.viewport));let o={...M.get()};R&&=(o={...Zt(n.controls,R),...o},null);let s=Rn(n.controls,o);M.set(s);let c=vt(n.controls,s),l=w.get();return N.set({...N.get(),stage:t,scene:n.activeScene,globals:l,controls:c}),V(),{controls:c,globals:l,colorScheme:k.get()}},onControlsFromComponent(e){if(i!==B)return;let t=Rn(j.get(),{...M.get(),...e});M.set(t),V()},onStatusChange(e){i===B&&N.set(e)}},r),P.set(an(r.location.href,{stage:t,scene:n,tools:a,baselineGlobals:S.get(),globals:w.get(),embedded:!0,frame:i}))},ie=(e,t=null)=>{if(m.get()===e&&t===h.get())return;R=null,M.set({}),j.set({}),b.set(void 0),x.set(void 0),g.set(d),m.set(e);let n=A.get().get(e);h.set(t??n?.scenes[0]??null),N.set(Ln(e,h.get(),w.get())),V(),re()},H=(e,t,n)=>{let r=w.get();if(N.set({...N.get(),globals:r}),V(),typeof e.reload==`function`?e.reload(t,n,{colorScheme:k.get()}):e.reload)re();else if(z){let e=B;z.setGlobals(r).then(t=>{e===B&&N.set(t)})}},ae=(e,t)=>{let n=o.get(e);if(!n)return;let r=Dt(n,t);if(!r.ok)return;let i=w.get()[e];if(Object.is(i,r.value))return;let a={...C.get()},s=S.get()[e];Object.is(r.value,s)?delete a[e]:a[e]=r.value,C.set(a),H(n,i,r.value)},oe=e=>{let t=o.get(e);if(!t)return;let n=C.get();if(!Object.hasOwn(n,e))return;let r=w.get()[e],i={...n};delete i[e],C.set(i),H(t,r,w.get()[e])},se=(e,t)=>{let n=t===void 0?e===null?null:y.get():t;_.set({width:e,height:n}),V()},ce=async e=>{let t=j.get();if(e===null)M.set({});else{let n=Rn(t,{...M.get(),...e});M.set(n)}if(z){let t=await z.setControls(e);return N.set(t),V(),t}return V(),N.get()},le=c.use(U(!1)),ue=(e,t=le)=>({value$:G(w,t=>t[e.id]),set:t=>ae(e.id,t),reset:()=>oe(e.id),getGlobal:e=>w.get()[e],setGlobal:ae,viewportWidth$:v,viewportHeight$:y,setViewport:se,status$:N,compact$:t,ui:I}),K=()=>{Bn(r,{shellThemeMode:E.get()})},de={list:()=>vn(e,void 0,w.get(),e.timeoutMs,r),status:async()=>z?z.status():N.get(),set:ce,mount:async()=>{if(!z)return N.get();let e=await z.mount();return N.set(e),e},unmount:async()=>{if(!z)return N.get();let e=await z.unmount();return N.set(e),e},check:t=>yn(e,t,r),dispose(){te=!0,ne?.(),ne=null,z=null,c.dispose()}};return re(),{scope:c,...e.brand?{brand:e.brand}:{},toolbar:i,activeStageId$:m,activeSceneName$:h,viewportWidth$:v,viewportHeight$:y,inspectorOpen$:T,shellThemeMode$:E,shellTheme$:k,stageMetaMap$:A,activeSchema$:j,canvasStatus$:N,iframeSrc$:P,canvasUrl$:ee,controlValues$:F,globals$:w,api:de,selectStage:ie,setViewport:se,setViewportWidth:e=>{_.set({width:e,height:y.get()})},commitViewport:V,setPatch:ce,setGlobal:ae,resetGlobal:oe,getToolContext:ue,toggleMount:()=>{N.get().mounted?de.unmount():de.mount()},setShellThemeMode:e=>{E.set(e),K()},openInspector:()=>T.set(!0),toggleInspector:()=>T.set(!T.get()),copyForAgent:()=>{let e=m.get(),n=e?t.byId.get(e):null,i=Sn({baseHref:r.location.href,stageId:e,file:n?.file??null,sceneName:h.get(),tools:a,baselineGlobals:S.get(),width:v.get(),height:y.get(),schema:j.get(),status:N.get()}),o=r.navigator;o?.clipboard?.writeText&&o.clipboard.writeText(i).catch(()=>{})},startBackgroundDiscovery:()=>{t.entries.some(t=>{let n=e.manifest?.[t.id];return!n?.title||!n?.scenes})&&(async()=>{let{stages:t}=await vn(e,void 0,w.get(),e.timeoutMs,r);if(te||t.length===0)return;let n=new Map(A.get());for(let e of t)L.has(e.id)||n.set(e.id,{title:e.title,scenes:e.scenes.map(e=>e.name)});A.set(n)})()}}}function Hn(e){return Y(t=>{let n=G(e.schema$,Object.keys),r=G(n,e=>e.length>0),i=(t,n)=>{let r=n.peek(),i=e.schema$.peek()[r],a=G(e.values$,e=>Object.hasOwn(e,r)?e[r]:i.initial);if(i.kind===`bool`){let n=ae(G(a,Boolean),t=>e.onPatch({[r]:t}));return t.h(`label`,{className:`check-row`},Z(`span`,{className:`control-label`,title:r},r),t.h(`div`,{className:`check-control`},t.h(`input`,{type:`checkbox`,className:`switch`,setup:(e,t)=>t.use(Ue(e,n))})))}if(i.kind===`select`){let n=ae(G(a,e=>{let t=i.options.findIndex(t=>Object.is(t,e));return String(Math.max(t,0))}),t=>{let n=i.options[Number(t)];n!==void 0&&e.onPatch({[r]:n})});return t.h(`div`,{className:`control-row`},Z(`span`,{className:`control-label`,title:r},r),t.h(`div`,{className:`select-wrap`},t.h(`select`,{className:`select`,setup:(e,t)=>t.use(He(e,n))},...i.options.map((e,t)=>Z(`option`,{value:String(t)},String(e)))),Z(`span`,{className:`select-chevron`},Z(`span`,{className:`st-icon i-lucide-chevron-down`,attrs:{"aria-hidden":`true`}}))))}if(i.kind===`number`){let n=G(a,String),o=t.h(`input`,{type:`number`,className:`input`,attrs:{min:i.min===void 0?null:String(i.min),max:i.max===void 0?null:String(i.max),step:i.step===void 0?null:String(i.step)},value:n,on:{input:t=>{let n=t.currentTarget.value.trim();if(n===``)return;let i=Number(n);Number.isFinite(i)&&e.onPatch({[r]:i})}}});if(i.min!==void 0&&i.max!==void 0){let a=t.h(`input`,{type:`range`,className:`input-range`,attrs:{min:String(i.min),max:String(i.max),step:i.step===void 0?null:String(i.step)},value:n,on:{input:t=>e.onPatch({[r]:Number(t.currentTarget.value)})}});return t.h(`div`,{className:`control-row`},Z(`span`,{className:`control-label`,title:r},r),t.h(`div`,{className:`range-group`},a,o))}return t.h(`div`,{className:`control-row`},Z(`span`,{className:`control-label`,title:r},r),o)}let o=ae(G(a,String),t=>e.onPatch({[r]:t}));return t.h(`div`,{className:`control-row`},Z(`span`,{className:`control-label`,title:r},r),t.h(`input`,{type:`text`,className:`input`,setup:(e,t)=>t.use(He(e,o))}))};return t.h(`section`,{className:`panel-section`},t.h(`div`,{className:`panel-header`},Z(`span`,{className:`panel-title`},`Controls`),t.h(rt(r,t=>t.h(`button`,{type:`button`,className:`btn btn-icon`,attrs:{"aria-label":`Reset`,title:`Reset controls`},on:{click:()=>e.onPatch(null)}},Z(`span`,{className:`st-icon i-lucide-rotate-ccw`,attrs:{"aria-hidden":`true`}}))))),t.h(rt(r,t=>t.h(`div`,{className:`controls-grid`},t.h(X(n,t=>`${t}:${e.schema$.peek()[t].kind}`,i))),()=>Z(`p`,{className:`empty-note`},`No controls`))))})}function Un(e){return Y(t=>{let n=G(e.status$,e=>e.mounted),r=G(n,e=>e?`Unmount`:`Mount`),i=G(e.status$,e=>String(e.errors.length)),a=G(e.status$,e=>e.leakTracking??`pending`),o=G(e.status$,e=>e.leakCount===null?`—`:String(e.leakCount)),s=G(e.status$,e=>e.errors),c=G(e.status$,e=>e.leaks??[]);return t.h(`section`,{className:`panel-section`},t.h(`div`,{className:`panel-header`},Z(`span`,{className:`panel-title`},`Diagnostics`),t.h(`button`,{type:`button`,className:`btn btn-icon`,attrs:{"aria-label":r,title:G(n,e=>e?`Unmount scene to check leaks`:`Mount scene`)},on:{click:e.onToggleMount}},t.h(it(n,(e,t)=>Z(`span`,{className:t?`st-icon i-lucide-box`:`st-icon i-lucide-box-dashed`,attrs:{"aria-hidden":`true`}}))))),t.h(`div`,{className:`diag-meta`},t.h(`div`,{className:`diag-row`},Z(`span`,{className:`diag-row-label`},`Errors`),t.h(`span`,{className:`diag-row-value`},i)),t.h(`div`,{className:`diag-row`},Z(`span`,{className:`diag-row-label`},`Tracking`),t.h(`span`,{className:`diag-row-value`},a)),t.h(`div`,{className:`diag-row`},Z(`span`,{className:`diag-row-label`},`Leaks`),t.h(`span`,{className:`diag-row-value`},o))),t.h(X(s,e=>`${e.source}:${e.message}:${e.stack??``}`,(e,t)=>e.h(`div`,{className:`diag-error`},e.h(`div`,G(t,e=>`[${e.source}] ${e.message}`)),e.h(rt(G(t,e=>!!e.stack),e=>e.h(`details`,Z(`summary`,`Stack`),e.h(`pre`,{className:`diag-stack`},G(t,e=>e.stack)))))))),t.h(X(c,e=>`${e.kind}:${e.name??``}:${e.createdAt??``}`,(e,t)=>e.h(`div`,{className:`diag-error`},e.h(`div`,G(t,e=>`${e.name?`${e.name} (${e.kind})`:e.kind} [size=${e.size}]`)),e.h(rt(G(t,e=>!!e.createdAt),e=>e.h(`details`,Z(`summary`,`createdAt`),e.h(`pre`,{className:`diag-stack`},G(t,e=>e.createdAt)))))))))})}var Wn=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <title>@embra/stage</title>
  <path fill="#FB4A1B" d="M12.01 67.9H87.99A42 42 0 0 1 12.01 67.9ZM23.09 17.75A42 42 0 0 1 31.35 12.37L68.5 59.5H36.5ZM9.09 59.5A42 42 0 0 1 16.49 24.68L27.68 59.5ZM39.62 9.3A42 42 0 0 1 90.91 59.5H79.2Z" />
</svg>
`,Gn=`Embra Stages`,Kn=[{mode:`system`,label:`System theme`,iconClass:`i-lucide-monitor`},{mode:`light`,label:`Light theme`,iconClass:`i-lucide-sun`},{mode:`dark`,label:`Dark theme`,iconClass:`i-lucide-moon`}];function qn(e){return{key:e.key,name:e.name,folders:Array.from(e.folders.values(),qn),stages:e.stages}}function Jn(e,t){let n=[],r=new Map;for(let i of e){let e=t.get(i.id),a=e?.title?e.title.split(`/`).filter(Boolean):[],o=a.length>0,s=o?a:i.id.split(`/`).filter(Boolean),c=s.pop();if(s.length===0){n.push({entry:i,label:c});continue}let l=r,u=``,d;for(let e of s){let t=e.toLowerCase();u=u?`${u}/${t}`:t;let n=l.get(t);n?o&&!n.hasTitleName&&(n.name=e,n.hasTitleName=!0):(n={key:u,name:e,hasTitleName:o,folders:new Map,stages:[]},l.set(t,n)),d=n,l=n.folders}d.stages.push({entry:i,label:c})}return{rootStages:n,folders:Array.from(r.values(),qn)}}function Yn(e){let t=e?.title??Gn,n=[];if(e?.logo!==null){let t=Z(`span`,{className:`brand-mark`,attrs:{"aria-hidden":`true`}});e?.logo===void 0?t.innerHTML=Wn:typeof e.logo==`string`?t.append(Z(`img`,{className:`brand-logo`,src:e.logo,alt:``})):typeof e.logo==`function`?t.append(e.logo()):t.append(e.logo),n.push(t)}return n.push(Z(`span`,{className:`brand-title`},t)),e?.href?Z(`a`,{className:`brand`,href:e.href},...n):Z(`div`,{className:`brand`},...n)}function Xn(e,t,n){let r=[];for(let i of e){let e=t.get(i.id),a=e?.title||i.id,o=a.split(`/`).filter(Boolean),s=o[o.length-1],c=o.slice(0,-1).join(` / `),l=o.join(` / `),u=s.toLowerCase().indexOf(n);(u!==-1||a.toLowerCase().includes(n)||i.id.toLowerCase().includes(n))&&r.push({key:i.id,kind:`stage`,stageId:i.id,sceneName:null,label:s,path:c||i.id,query:n,rank:u===0?0:u>0?1:2});let d=e?.scenes??[];for(let e of d){let t=e.toLowerCase().indexOf(n);t!==-1&&r.push({key:`${i.id}/${e}`,kind:`scene`,stageId:i.id,sceneName:e,label:e,path:l,query:n,rank:t===0?0:1})}}return r.sort((e,t)=>e.rank-t.rank),r}function Zn(e){return it(e,(e,{text:t,query:n})=>{let r=document.createDocumentFragment(),i=t.toLowerCase(),a=n.length,o=0,s=i.indexOf(n,o);for(;s!==-1;)s>o&&r.append(t.slice(o,s)),r.append(Z(`mark`,{className:`search-mark`},t.slice(s,s+a))),o=s+a,s=i.indexOf(n,o);return o<t.length&&r.append(t.slice(o)),r})}function Qn(e){return Y(t=>{let n=e.activeStageId$.peek(),r=t.use(U(n?new Set([n]):new Set));t.use(e.activeStageId$.subscribe(e=>{if(e&&!r.peek().has(e)){let t=new Set(r.peek());t.add(e),r.set(t)}},{sync:!0,immediate:!1}));let i=Yn(e.brand),a=Z(`span`,{className:`stage-credit-mark`,attrs:{"aria-hidden":`true`}});a.innerHTML=Wn;let o=t.use(U(!1)),s=G(e.filterQuery$,e=>e.trim().toLowerCase()),c=G(s,e=>e.length>0),l=G(e.filterQuery$,e=>e.length>0),u=G(e.metaMap$,t=>Jn(e.entries,t)),d=G(u,e=>e.rootStages),f=G(u,e=>e.folders),p=G([s,e.metaMap$],(t,n)=>t?Xn(e.entries,n,t):[]),m=W(()=>c.get()?p.get().length>0?`results`:`empty`:`idle`),h=t=>Y(n=>{let i=t.peek().entry,a=G(e.activeStageId$,e=>e===i.id),o=G(t,e=>e.label),s=G(e.metaMap$,e=>e.get(i.id)?.scenes??[]),c=G(s,e=>e.length>0),l=W(()=>c.get()&&r.get().has(i.id));return n.h(`div`,{className:`tree-stage`},n.h(`button`,{type:`button`,className:`tree-stage-btn`,attrs:{"data-active":G(a,String),"data-has-scenes":G(c,String),"data-open":G(l,String)},on:{click:()=>{if(e.activeStageId$.get()===i.id&&c.get()){let e=new Set(r.peek());e.has(i.id)?e.delete(i.id):e.add(i.id),r.set(e)}else e.onSelectStage(i.id,null)}}},Z(`span`,{className:`tree-stage-chevron st-icon i-lucide-chevron-right`,attrs:{"aria-hidden":`true`}}),Z(`span`,{className:`tree-stage-icon st-icon i-lucide-box`,attrs:{"aria-hidden":`true`}}),n.h(`span`,{className:`tree-stage-label`},o)),n.h(rt(l,t=>t.h(`div`,{className:`tree-scenes`},t.h(X(s,e=>e,(t,n)=>t.h(`button`,{type:`button`,className:`tree-scene-btn`,attrs:{"data-active":W(()=>String(e.activeStageId$.get()===i.id&&e.activeSceneName$.get()===n.get()))},on:{click:()=>e.onSelectStage(i.id,n.get())}},Z(`span`,{className:`tree-scene-icon st-icon i-lucide-bookmark`,attrs:{"aria-hidden":`true`}}),t.h(`span`,{className:`tree-scene-label`},n))))))))}),g=(e,t)=>{let n=G(t,e=>e.stages),r=G(t,e=>e.folders);return e.h(`details`,{className:`tree-folder`,open:!0},e.h(`summary`,e.h(`span`,{className:`tree-folder-label`},G(t,e=>e.name)),Z(`span`,{className:`tree-folder-chevron st-icon i-lucide-chevron-right`,attrs:{"aria-hidden":`true`}})),e.h(`div`,{className:`tree-folder-items`},e.h(X(n,e=>e.entry.id,(e,t)=>e.h(h(t)))),e.h(X(r,e=>e.key,g))))},_=(t,n)=>{let r=n.peek(),i=G(n,e=>({text:e.label,query:e.query})),a=G(n,e=>({text:e.path,query:e.query})),o=W(()=>{let t=n.get();return e.activeStageId$.get()===t.stageId?t.kind===`stage`||e.activeSceneName$.get()===t.sceneName:!1}),s=r.kind===`scene`?`i-lucide-bookmark`:`i-lucide-box`;return t.h(`button`,{type:`button`,className:`search-result-btn`,attrs:{"data-kind":r.kind,"data-active":G(o,String)},on:{click:()=>{let t=n.peek();e.onSelectStage(t.stageId,t.sceneName)}}},Z(`span`,{className:`search-result-icon st-icon ${s}`,attrs:{"aria-hidden":`true`}}),t.h(`span`,{className:`search-result-body`},t.h(`span`,{className:`search-result-label`},t.h(Zn(i))),t.h(`span`,{className:`search-result-path`},t.h(Zn(a)))))},v=t.h(`div`,{className:`sidebar-settings-menu`,attrs:{popover:`auto`},on:{toggle:e=>{o.set(e.newState===`open`)}}},t.h(`div`,{className:`overflow-row`},Z(`span`,{className:`overflow-label`},`Theme`),t.h(`div`,{className:`segmented`,attrs:{role:`group`,"aria-label":`Shell theme`}},...Kn.map(n=>t.h(`button`,{type:`button`,className:`btn`,attrs:{title:n.label,"aria-label":n.label,"data-active":G(e.shellThemeMode$,e=>String(e===n.mode))},on:{click:()=>e.onSelectShellThemeMode(n.mode)}},Z(`span`,{className:`st-icon ${n.iconClass}`,attrs:{"aria-hidden":`true`}})))))),y=t.h(`footer`,{className:`sidebar-footer`}),b=G(o,String),x=t.h(`button`,{type:`button`,className:`btn btn-icon`,attrs:{title:`Settings`,"aria-label":`Settings`,"aria-haspopup":`true`,"aria-expanded":b,"data-active":b},on:{click:()=>{let e=x.getBoundingClientRect(),t=y.getBoundingClientRect(),n=x.ownerDocument.defaultView,r=n?n.innerHeight:0;if(v.style.left=`${Math.max(8,Math.round(t.left+12))}px`,v.style.bottom=`${Math.max(8,Math.round(r-e.top+6))}px`,v.style.width=`${Math.max(184,Math.round(t.width-24))}px`,typeof v.togglePopover==`function`)v.togglePopover();else{let e=!o.peek();v.toggleAttribute(`data-open`,e),o.set(e)}}}},Z(`span`,{className:`st-icon i-lucide-settings`,attrs:{"aria-hidden":`true`}}));y.append(Z(`a`,{className:`stage-credit`,href:`https://github.com/embrajs/stage`,attrs:{target:`_blank`,rel:`noopener noreferrer`}},a,Z(`span`,`embrajs/stage`)),x,v);let S=t.h(`input`,{type:`search`,className:`filter-input`,placeholder:`Filter stages...`,attrs:{"aria-label":`Filter stages`},on:{keydown:t=>{t.key===`Escape`&&e.filterQuery$.peek()&&(t.preventDefault(),e.filterQuery$.set(``))}},setup:(t,n)=>n.use(He(t,e.filterQuery$))});return t.h(`aside`,{className:`sidebar`},i,t.h(`div`,{className:`sidebar-search`},Z(`span`,{className:`search-icon`},Z(`span`,{className:`st-icon i-lucide-search`,attrs:{"aria-hidden":`true`}})),S,t.h(rt(l,t=>t.h(`button`,{type:`button`,className:`search-clear`,attrs:{"aria-label":`Clear filter`,title:`Clear filter`},on:{click:()=>{e.filterQuery$.set(``),S.focus()}}},Z(`span`,{className:`st-icon i-lucide-x`,attrs:{"aria-hidden":`true`}}))))),t.h(`nav`,{className:`tree`},t.h(`div`,{className:`tree-list`,hidden:c},t.h(X(d,e=>e.entry.id,(e,t)=>e.h(h(t)))),t.h(X(f,e=>e.key,g))),t.h(it(m,(e,t)=>t===`results`?e.h(`div`,{className:`search-results`},e.h(X(p,e=>e.key,_))):t===`empty`?Z(`p`,{className:`tree-empty`},`No matching stages`):null))),y)})}var $n=new Set,er={center:0,start:1,end:2};function tr(e,t){if(e.priority!==t.priority)return t.priority-e.priority;let n=er[e.slot]-er[t.slot];return n===0?e.index-t.index:n}function nr(e,t,n,r,i,a){let o=0,s=0,c=-1,l=0;for(let a of e){if(a.slot!==t||!n.has(a.index))continue;let e=r?a.compactWidth:a.normalWidth;a.group===c?(l+=1,o+=i+e):(c=a.group,s+=1,l=1,o+=e)}return s>1&&(o+=(s-1)*(a+i*2)),l>0?o:0}function rr(e,t,n,r,i,a){let{itemGap:o,slotGap:s,sepWidth:c,overflowButtonWidth:l}=a,u=nr(e,`start`,t,n,o,c),d=nr(e,`center`,t,n,o,c),f=nr(e,`end`,t,n,o,c),p=r;return(f>0||i)&&(p+=c+o*2),f>0&&(p+=f),i&&(p+=l+(f>0?o:0)),u+d+p+s*2}function ir(e){let{availableWidth:t,items:n,coreFullWidth:r,coreCompactWidth:i}=e;if(t<=0)return{compact:!1,overflowed:$n};let a=new Set;for(let e of n)a.add(e.index);if(rr(n,a,!1,r,!1,e)<=t)return{compact:!1,overflowed:$n};if(rr(n,a,!0,i,!1,e)<=t)return{compact:!0,overflowed:$n};let o=new Set,s=[...n].sort(tr);for(let r of s)o.add(r.index),rr(n,o,!0,i,o.size<n.length,e)>t&&o.delete(r.index);let c=new Set;for(let e of n)o.has(e.index)||c.add(e.index);return{compact:!0,overflowed:c}}var ar=4,or=8,sr=9,cr=28;function lr(e){if(typeof e.hidePopover==`function`)try{e.hidePopover()}catch{}else e.removeAttribute(`data-open`)}function ur(e){return Y(t=>{let n=t.use(U(!1)),r=t.use(U(0)),i=t.use(U(!1)),a=G(e.status$,e=>e.errors.length>0?{tone:`fail`,label:`${e.errors.length} err`}:e.leakTracking===`active`&&e.leakCount!==null&&e.leakCount>0?{tone:`fail`,label:`${e.leakCount} leaks`}:!e.mounted&&e.leakTracking!==null?e.leakTracking===`active`&&e.leakCount===0?{tone:`pass`,label:`0 leaks`}:{tone:`neutral`,label:`unmounted`}:null),o=G(a,e=>e===null),s=G(a,e=>e?.tone??`neutral`),c=G(a,e=>e?.label??``),l=G(e.copied$,e=>e?`Copied`:`Copy for Agent`),u=[],d={start:[],center:[],end:[]},f=[],p=(r,i)=>{let a=Tt(i),o=[],s=0;for(let i of a){let a=[],c=Z(`div`,{className:`toolbar-group`});for(let o of i){let i=o.render(e.getToolContext(o,n));if(!i)continue;let l=t.h(`div`,{className:`toolbar-item`,attrs:{"data-tool-id":o.id}},Ne(i)?t.h(i):i),d=Z(`div`,{className:`overflow-control`}),p=Z(`div`,{className:`overflow-row`,hidden:!0},Z(`span`,{className:`overflow-label`},o.label??o.id),d),m={index:u.length,slot:r,group:s,priority:o.priority??0,el:l,groupEl:c,popoverRowEl:p,popoverControlEl:d,normalWidth:0,compactWidth:0};u.push(m),a.push(m),c.appendChild(l),f.push(p)}if(a.length===0)continue;let l=d[r].length>0?Z(`span`,{className:`toolbar-sep`}):null;l&&o.push(l),o.push(c),d[r].push({groupEl:c,sepEl:l,items:a}),s+=1}return o},m=p(`start`,e.toolbar?.start),h=p(`center`,e.toolbar?.center),g=p(`end`,e.toolbar?.end),_=t.h(`div`,{className:`toolbar-overflow-menu`,attrs:{popover:`auto`,role:`menu`,"aria-label":`More tools`},setup:(e,t)=>{t.use(J(e,`toggle`,e=>{i.set(e.newState===`open`)}))}},...f),v=G(i,String),y=t.h(`button`,{type:`button`,className:`btn btn-icon`,hidden:G(r,e=>e===0),attrs:{"aria-label":`More tools`,title:`More tools`,"aria-haspopup":`menu`,"aria-expanded":v,"data-active":v},on:{click:()=>{let e=y.getBoundingClientRect(),t=y.ownerDocument.defaultView,n=t?t.innerWidth:1024;if(_.style.top=`${Math.round(e.bottom+4)}px`,_.style.right=`${Math.max(8,Math.round(n-e.right))}px`,typeof _.togglePopover==`function`)_.togglePopover();else{let e=!i.peek();_.toggleAttribute(`data-open`,e),i.set(e)}}}},Z(`span`,{className:`st-icon i-lucide-ellipsis`,attrs:{"aria-hidden":`true`}})),b=Z(`span`,{className:`toolbar-sep`,hidden:g.length===0}),x=t.h(`div`,{className:`toolbar-core`},t.h(`button`,{type:`button`,className:`status-pill`,hidden:o,attrs:{"data-tone":s,title:`Open diagnostics`,"aria-label":G(a,e=>e?`Diagnostics: ${e.label}`:null)},on:{click:e.onOpenInspector}},t.h(`span`,{className:`status-dot`,attrs:{"data-tone":s}}),t.h(`span`,c)),t.h(`div`,{className:`toolbar-group`},t.h(`a`,{className:`btn btn-icon`,attrs:{href:e.canvasUrl$,target:`_blank`,rel:`noopener`,title:`Open isolated Canvas`,"aria-label":`Open isolated Canvas`}},Z(`span`,{className:`st-icon i-lucide-arrow-up-right`,attrs:{"aria-hidden":`true`}})),t.h(`button`,{type:`button`,className:`btn btn-icon`,attrs:{title:l,"aria-label":l},on:{click:e.onCopy}},t.h(it(e.copied$,(e,t)=>Z(`span`,{className:t?`st-icon i-lucide-check`:`st-icon i-lucide-copy`,attrs:{"aria-hidden":`true`}}))))),Z(`span`,{className:`toolbar-sep`}),t.h(`button`,{type:`button`,className:`btn btn-icon`,attrs:{"aria-label":`Toggle inspector`,title:`Toggle inspector`,"data-active":G(e.inspectorOpen$,String)},on:{click:e.onToggleInspector}},Z(`span`,{className:`st-icon i-lucide-panel-right`,attrs:{"aria-hidden":`true`}}))),S=0,C=!1,w=0,T=e=>{let t=Math.ceil(x.getBoundingClientRect().width);t>0&&(S=t);for(let t of u){if(t.el.parentNode!==t.groupEl)continue;let n=Math.ceil(t.el.getBoundingClientRect().width);n<=0||(e?t.compactWidth=n:t.normalWidth=n)}},E=()=>u.map(e=>({index:e.index,slot:e.slot,group:e.group,priority:e.priority,normalWidth:e.normalWidth,compactWidth:e.compactWidth>0?e.compactWidth:e.normalWidth})),D=e=>{if(e<=0)return;w=e,T(n.peek());let t=()=>({availableWidth:e,items:E(),coreFullWidth:S,coreCompactWidth:S,overflowButtonWidth:cr,itemGap:ar,slotGap:or,sepWidth:sr}),a=ir(t());a.compact&&!C&&(n.set(!0),re(),T(!0),C=!0,a=ir(t())),n.set(a.compact),r.set(a.overflowed.size);for(let e of u)a.overflowed.has(e.index)?(e.el.parentNode!==e.popoverControlEl&&e.popoverControlEl.appendChild(e.el),e.popoverRowEl.hidden=!1):(e.groupEl.appendChild(e.el),e.popoverRowEl.hidden=!0);for(let e of[`start`,`center`,`end`]){let t=0;for(let n of d[e]){let e=n.items.some(e=>!a.overflowed.has(e.index));n.groupEl.hidden=!e,n.sepEl&&(n.sepEl.hidden=!e||t===0),e&&(t+=1)}}let o=d.end.some(e=>!e.groupEl.hidden);b.hidden=!o&&a.overflowed.size===0,a.overflowed.size===0&&i.peek()&&(lr(_),i.set(!1))},O=G([o,c],(e,t)=>`${e}:${t}`);return t.use(O.subscribe(()=>{w>0&&D(w)},{immediate:!1})),t.h(`header`,{className:`toolbar`,setup:(e,t)=>{typeof ResizeObserver<`u`&&t.use(ot(e,e=>{D(Math.floor(e.contentRect.width))}))}},t.h(`div`,{className:`toolbar-slot toolbar-slot-start`},...m),t.h(`div`,{className:`toolbar-slot toolbar-slot-center`},...h),t.h(`div`,{className:`toolbar-slot toolbar-slot-end`},...g,y,b,x),_)})}function dr({entries:e,store:t}){return Y(n=>{let r=n.use(U(``)),i=n.use(U(!1)),a=n.use(U(!1)),o=n.h(`iframe`,{className:`canvas-frame`,title:`Stage Canvas`,attrs:{src:t.iframeSrc$,"data-dragging":G(i,String)},style:{width:G(t.viewportWidth$,e=>e===null?`100%`:`${e}px`),height:G(t.viewportHeight$,e=>e===null?`100%`:`${e}px`)}}),s=n.h(`div`,{className:`resize-handle`,title:`Drag to resize width`,setup:(e,n)=>{let r=0,a=0;n.use(st(e,{onStart(e){e.preventDefault(),r=e.clientX,a=o.getBoundingClientRect().width||t.viewportWidth$.get()||768,i.set(!0)},onMove(e){let n=Math.max(200,Math.round(a+(e.clientX-r)));t.setViewportWidth(n)},onEnd(){i.set(!1),t.commitViewport()}}))}});return n.h(`div`,{className:`shell`,attrs:{"data-shell-theme":t.shellTheme$,"data-inspector":G(t.inspectorOpen$,e=>e?`open`:`closed`)}},n.h(Qn({brand:t.brand,entries:e,metaMap$:t.stageMetaMap$,activeStageId$:t.activeStageId$,activeSceneName$:t.activeSceneName$,filterQuery$:r,shellThemeMode$:t.shellThemeMode$,onSelectStage:t.selectStage,onSelectShellThemeMode:t.setShellThemeMode})),n.h(ur({toolbar:t.toolbar,getToolContext:t.getToolContext,status$:t.canvasStatus$,inspectorOpen$:t.inspectorOpen$,copied$:a,canvasUrl$:t.canvasUrl$,onCopy:()=>{t.copyForAgent(),a.set(!0),setTimeout(()=>a.set(!1),1200)},onOpenInspector:t.openInspector,onToggleInspector:t.toggleInspector})),n.h(`main`,{className:`canvas-area`,attrs:{"data-full":G(t.viewportWidth$,e=>String(e===null))}},n.h(`div`,{className:`frame-shell`},o,s)),n.h(`aside`,{className:`inspector`},n.h(Hn({schema$:t.activeSchema$,values$:t.controlValues$,onPatch:e=>{t.setPatch(e)}})),n.h(Un({status$:t.canvasStatus$,onToggleMount:t.toggleMount}))))})}var fr=`
:host,
[data-shell-theme="light"] {
  /* Radix Colors Pure Gray 12-Step (Light) */
  --gray-1: #fcfcfc;
  --gray-2: #f9f9f9;
  --gray-3: #f0f0f0;
  --gray-4: #e8e8e8;
  --gray-5: #e0e0e0;
  --gray-6: #d9d9d9;
  --gray-7: #cecece;
  --gray-8: #bbbbbb;
  --gray-9: #8d8d8d;
  --gray-10: #838383;
  --gray-11: #646464;
  --gray-12: #202020;

  --st-bg: var(--gray-1);
  --st-surface: var(--gray-2);
  --st-surface-elevated: #ffffff;
  --st-menu-bg: #ffffff;
  --st-menu-hover: var(--gray-3);
  --st-menu-shadow: 0 4px 16px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.04);
  --st-fill: var(--gray-3);
  --st-fill-hover: var(--gray-4);
  --st-well: var(--gray-3);
  --st-border: var(--gray-6);
  --st-border-strong: var(--gray-8);
  --st-text: var(--gray-12);
  --st-text-secondary: var(--gray-11);
  --st-text-muted: var(--gray-10);
  --st-accent: #fb4a1b;
  --st-accent-subtle: rgba(251, 74, 27, 0.08);
  --st-pass: #16a34a;
  --st-error-bg: rgba(251, 74, 27, 0.06);
  --st-error-border: rgba(251, 74, 27, 0.24);
  --st-error-text: #9a2b14;
  color-scheme: light;
}

:host([data-shell-theme="dark"]),
[data-shell-theme="dark"] {
  /* Radix Colors Pure Gray 12-Step (Dark) */
  --gray-1: #111111;
  --gray-2: #191919;
  --gray-3: #222222;
  --gray-4: #2a2a2a;
  --gray-5: #313131;
  --gray-6: #3a3a3a;
  --gray-7: #484848;
  --gray-8: #606060;
  --gray-9: #6e6e6e;
  --gray-10: #7b7b7b;
  --gray-11: #b4b4b4;
  --gray-12: #eeeeee;

  --st-bg: var(--gray-1);
  --st-surface: var(--gray-2);
  --st-surface-elevated: var(--gray-4);
  --st-menu-bg: var(--gray-3);
  --st-menu-hover: var(--gray-5);
  --st-menu-shadow: 0 8px 24px rgba(0, 0, 0, 0.48), 0 1px 4px rgba(0, 0, 0, 0.24);
  --st-fill: var(--gray-3);
  --st-fill-hover: var(--gray-4);
  --st-well: var(--gray-1);
  --st-border: var(--gray-6);
  --st-border-strong: var(--gray-8);
  --st-text: var(--gray-12);
  --st-text-secondary: var(--gray-11);
  --st-text-muted: var(--gray-10);
  --st-accent: #fb4a1b;
  --st-accent-subtle: rgba(251, 74, 27, 0.14);
  --st-pass: #22c55e;
  --st-error-bg: rgba(251, 74, 27, 0.10);
  --st-error-border: rgba(251, 74, 27, 0.30);
  --st-error-text: #ffb8a8;
  color-scheme: dark;
}

:host {
  all: initial;
  display: block;

  /* Radix 4px Spacing Scale */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;

  /* Concentric Radii */
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-full: 9999px;
}

*, *::before, *::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

.shell,
.shell-preview {
  color: var(--st-text);
  background: var(--st-bg);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 13px;
  line-height: 18px;
  font-weight: 400;
  -webkit-font-smoothing: antialiased;
}

.shell {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr) var(--inspector-width, 268px);
  grid-template-rows: 40px minmax(0, 1fr);
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.shell[data-inspector="closed"] {
  --inspector-width: 0px;
}

.shell-preview {
  width: 100%;
  height: 100%;
}

button:focus-visible,
select:focus-visible,
input:focus-visible,
summary:focus-visible,
a:focus-visible {
  outline: 1.5px solid var(--st-border-strong);
  outline-offset: -1px;
}

/* Icons */
.i-lucide-arrow-left-right{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M8 3L4 7l4 4M4 7h16m-4 14l4-4l-4-4m4 4H4'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-arrow-up-right{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M7 7h10v10M7 17L17 7'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-ban{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='10'%2F%3E%3Cpath d='M4.929 4.929L19.07 19.071'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-bookmark{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-box{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z'%2F%3E%3Cpath d='m3.3 7l8.7 5l8.7-5M12 22V12'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-box-dashed{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M12 12v3m0 7v-3m6.268-.268l1.732-1a2 2 0 0 0 1-1.733V14m-.3-7L18 8.552M21 10V8a2 2 0 0 0-1-1.73l-1.732-1M3 10V8a2 2 0 0 1 1-1.73l1.732-1M3.3 7L6 8.552m-.268 10.18l-1.732-1A2 2 0 0 1 3 16v-2m6.268 6.732l1.732 1a2 2 0 0 0 2-.002l1.732-.998M9.268 3.27l1.732-1a2 2 0 0 1 2 0l1.732 1m-5.264 7.27l2.533 1.462l2.533-1.463'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-check{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M20 6L9 17l-5-5'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-chevron-down{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m6 9l6 6l6-6'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-chevron-right{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m9 18l6-6l-6-6'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-copy{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Crect width='14' height='14' x='8' y='8' rx='2' ry='2'%2F%3E%3Cpath d='M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-eclipse{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='10'%2F%3E%3Cpath d='M12 2a7 7 0 1 0 10 10'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-ellipsis{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='1'%2F%3E%3Ccircle cx='19' cy='12' r='1'%2F%3E%3Ccircle cx='5' cy='12' r='1'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-globe{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='10'%2F%3E%3Cpath d='M12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20M2 12h20'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-grid-2x2{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M12 3v18m-9-9h18'%2F%3E%3Crect width='18' height='18' x='3' y='3' rx='2'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-monitor{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Crect width='20' height='14' x='2' y='3' rx='2'%2F%3E%3Cpath d='M8 21h8m-4-4v4'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-moon{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-palette{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M12 22a1 1 0 0 1 0-20a10 9 0 0 1 10 9a5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z'%2F%3E%3Ccircle cx='13.5' cy='6.5' r='.5' fill='currentColor'%2F%3E%3Ccircle cx='17.5' cy='10.5' r='.5' fill='currentColor'%2F%3E%3Ccircle cx='6.5' cy='12.5' r='.5' fill='currentColor'%2F%3E%3Ccircle cx='8.5' cy='7.5' r='.5' fill='currentColor'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-panel-right{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Crect width='18' height='18' x='3' y='3' rx='2'%2F%3E%3Cpath d='M15 3v18'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-rotate-ccw{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M3 12a9 9 0 1 0 9-9a9.75 9.75 0 0 0-6.74 2.74L3 8'%2F%3E%3Cpath d='M3 3v5h5'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-search{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='m21 21l-4.34-4.34'%2F%3E%3Ccircle cx='11' cy='11' r='8'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-settings{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M9.671 4.136a2.34 2.34 0 0 1 4.659 0a2.34 2.34 0 0 0 3.319 1.915a2.34 2.34 0 0 1 2.33 4.033a2.34 2.34 0 0 0 0 3.831a2.34 2.34 0 0 1-2.33 4.033a2.34 2.34 0 0 0-3.319 1.915a2.34 2.34 0 0 1-4.659 0a2.34 2.34 0 0 0-3.32-1.915a2.34 2.34 0 0 1-2.33-4.033a2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915'%2F%3E%3Ccircle cx='12' cy='12' r='3'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-sun{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='4'%2F%3E%3Cpath d='M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-swatch-book{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='M11 17a4 4 0 0 1-8 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2Z'%2F%3E%3Cpath d='M16.7 13H19a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7m0-4h.01'%2F%3E%3Cpath d='m11 8l2.3-2.3a2.4 2.4 0 0 1 3.404.004L18.6 7.6a2.4 2.4 0 0 1 .026 3.434L9.9 19.8'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}.i-lucide-x{--un-icon:url("data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' width='1em' height='1em' xmlns='http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg' %3E%3Cpath fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M18 6L6 18M6 6l12 12'%2F%3E%3C%2Fsvg%3E");-webkit-mask:var(--un-icon) no-repeat;mask:var(--un-icon) no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;background-color:currentColor;color:inherit;width:1em;height:1em;}

.st-icon {
  display: inline-block;
  font-size: 14px;
  line-height: 1;
  flex-shrink: 0;
}

.st-icon-raw {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.st-icon-raw svg,
.st-icon-img {
  width: 14px;
  height: 14px;
  display: block;
  object-fit: contain;
  flex-shrink: 0;
}

/* Sidebar */
.sidebar {
  grid-column: 1;
  grid-row: 1 / 3;
  display: flex;
  flex-direction: column;
  background: var(--st-surface);
  overflow: hidden;
  min-width: 0;
  height: 100%;
}

.shell > .sidebar {
  border-right: 1px solid var(--st-border);
}

.brand {
  height: 40px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0 var(--space-3);
  font-weight: 500;
  font-size: 13px;
  line-height: 18px;
  letter-spacing: -0.01em;
  color: var(--st-text);
  text-decoration: none;
  min-width: 0;
  flex-shrink: 0;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.brand-mark svg,
.brand-logo,
.brand svg {
  width: 16px;
  height: 16px;
  object-fit: contain;
  display: block;
  flex-shrink: 0;
}

.brand-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.sidebar-search {
  position: relative;
  margin: 2px var(--space-3) var(--space-2);
  flex-shrink: 0;
}

.search-icon {
  position: absolute;
  left: var(--space-2);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  color: var(--st-text-muted);
  pointer-events: none;
}

.search-icon .st-icon {
  font-size: 13px;
}

.filter-input {
  width: 100%;
  height: 28px;
  padding: 0 26px 0 28px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--st-fill);
  color: var(--st-text);
  font: inherit;
  font-size: 12.5px;
  line-height: 16px;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.search-clear {
  position: absolute;
  right: 5px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--st-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.search-clear:hover {
  background: var(--st-fill-hover);
  color: var(--st-text);
}

.search-clear .st-icon {
  font-size: 12px;
}

.filter-input::placeholder {
  color: var(--st-text-muted);
}

.filter-input:focus {
  outline: none;
  background: var(--st-surface-elevated);
  border-color: var(--st-border-strong);
}

.filter-input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}

.tree {
  flex: 1;
  overflow-y: auto;
  padding: 6px var(--space-3) var(--space-3);
}

.tree-folder {
  margin-top: 14px;
}

.tree-folder:first-child {
  margin-top: 2px;
}

.tree-folder-items .tree-folder {
  margin-top: 6px;
  padding-left: var(--space-3);
}

.tree-folder > summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1);
  cursor: pointer;
  height: 22px;
  padding: 0 6px;
  margin-bottom: 2px;
  border-radius: var(--radius-sm);
  color: var(--gray-9);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  user-select: none;
  transition: color 100ms ease;
}

.tree-folder > summary::-webkit-details-marker {
  display: none;
}

.tree-folder-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.tree-folder-chevron {
  font-size: 12px;
  color: var(--gray-9);
  opacity: 0;
  transform: rotate(90deg);
  transition: transform 120ms ease, opacity 120ms ease;
}

.tree-folder > summary:hover .tree-folder-chevron,
.tree-folder > summary:focus-visible .tree-folder-chevron {
  opacity: 0.8;
}

.tree-folder:not([open]) > summary .tree-folder-chevron {
  opacity: 0.8;
  transform: rotate(0deg);
}

.tree-folder > summary:hover {
  color: var(--st-text-secondary);
}

.tree-stage {
  margin: 1px 0;
}

.tree-stage-btn {
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: color-mix(in srgb, var(--st-text) 82%, var(--st-surface));
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  font-weight: 450;
  letter-spacing: -0.01em;
  text-align: left;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.tree-stage-btn:hover {
  background: var(--st-fill);
  color: var(--st-text);
}

.tree-stage-btn[data-active="true"] {
  color: var(--st-text);
  font-weight: 550;
}

.tree-stage-btn[data-active="true"][data-open="false"] {
  background: var(--st-fill-hover);
}

.tree-stage-chevron {
  width: 11px;
  height: 11px;
  font-size: 11px;
  color: var(--gray-8);
  transition: transform 120ms ease, color 100ms ease, opacity 120ms ease;
}

.tree-stage-btn[data-has-scenes="false"] .tree-stage-chevron {
  opacity: 0;
}

.tree-stage-btn[data-has-scenes="true"][data-open="true"] .tree-stage-chevron {
  transform: rotate(90deg);
  color: var(--gray-9);
}

.tree-stage-btn:hover .tree-stage-chevron {
  color: var(--st-text-muted);
}

.tree-stage-icon {
  width: 14px;
  height: 14px;
  font-size: 13.5px;
  color: var(--gray-9);
  transition: color 100ms ease;
}

.tree-stage-btn:hover .tree-stage-icon {
  color: var(--st-text-secondary);
}

.tree-stage-btn[data-active="true"] .tree-stage-icon {
  color: var(--st-text);
}

.tree-stage-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}

.tree-scenes {
  display: flex;
  flex-direction: column;
  padding-left: 10px;
  margin: 2px 0 var(--space-1) 11px;
  gap: 1px;
  border-left: 1px solid var(--gray-5);
}

.tree-scene-btn {
  width: 100%;
  height: 26px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: color-mix(in srgb, var(--st-text) 82%, var(--st-surface));
  font: inherit;
  font-size: 12.5px;
  line-height: 16px;
  letter-spacing: -0.008em;
  text-align: left;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.tree-scene-icon {
  width: 12px;
  height: 12px;
  font-size: 12px;
  color: var(--gray-8);
  transition: color 100ms ease;
}

.tree-scene-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}

.tree-scene-btn:hover {
  color: var(--st-text);
  background: var(--st-fill);
}

.tree-scene-btn:hover .tree-scene-icon {
  color: var(--st-text-secondary);
}

.tree-scene-btn[data-active="true"] {
  background: var(--st-fill-hover);
  color: var(--st-text);
  font-weight: 500;
}

.tree-scene-btn[data-active="true"] .tree-scene-icon {
  color: var(--st-accent);
}

.tree-empty {
  padding: var(--space-3) var(--space-2);
  color: var(--st-text-muted);
  font-size: 12px;
  line-height: 16px;
  margin: 0;
}

.search-results {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.search-result-btn {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: 6px var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 100ms ease;
}

.search-result-btn:hover {
  background: var(--st-fill);
}

.search-result-btn[data-active="true"] {
  background: var(--st-fill-hover);
}

.search-result-icon {
  margin-top: 2px;
  width: 14px;
  height: 14px;
  font-size: 13px;
  color: var(--gray-9);
  transition: color 100ms ease;
}

.search-result-btn[data-kind="scene"] .search-result-icon {
  font-size: 12px;
  margin-top: 3px;
  color: var(--gray-8);
}

.search-result-btn:hover .search-result-icon {
  color: var(--st-text-secondary);
}

.search-result-btn[data-active="true"][data-kind="stage"] .search-result-icon {
  color: var(--st-text);
}

.search-result-btn[data-active="true"][data-kind="scene"] .search-result-icon {
  color: var(--st-accent);
}

.search-result-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.search-result-label {
  font-size: 13px;
  line-height: 18px;
  font-weight: 500;
  letter-spacing: -0.01em;
  color: var(--st-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-result-path {
  font-size: 11px;
  line-height: 15px;
  color: var(--st-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-mark {
  background: transparent;
  color: var(--st-accent);
  font-weight: 600;
}

.sidebar-footer {
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 0 var(--space-3);
  border-top: 1px solid var(--st-border);
  flex-shrink: 0;
}

.sidebar-footer .btn-icon {
  margin-right: -7px;
}

.stage-credit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--st-text-muted);
  font-size: 11px;
  line-height: 16px;
  letter-spacing: 0.01em;
  text-decoration: none;
  user-select: none;
  transition: color 100ms ease;
}

.stage-credit:hover {
  color: var(--st-text);
}

.stage-credit-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.stage-credit-mark svg {
  width: 14px;
  height: 14px;
  display: block;
}

.stage-credit-mark svg path {
  fill: currentColor;
  transition: fill 120ms ease;
}

.stage-credit:hover .stage-credit-mark svg path,
.stage-credit:focus-visible .stage-credit-mark svg path {
  fill: var(--st-accent);
}

/* Toolbar */
.toolbar {
  grid-column: 2 / 4;
  grid-row: 1;
  height: 40px;
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
  align-items: center;
  gap: var(--space-2);
  padding: 0 var(--space-3);
  background: var(--st-bg);
  min-width: 0;
  overflow: hidden;
}

.shell > .toolbar {
  border-bottom: 1px solid var(--st-border);
}

.toolbar-slot {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.toolbar-slot-start {
  justify-self: start;
}

.toolbar-slot-center {
  justify-self: center;
}

.toolbar-slot-end {
  justify-self: end;
}

.toolbar-group,
.toolbar-core,
.toolbar-item,
.toolbar-control {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  flex-shrink: 0;
}

.toolbar-overflow-menu,
.sidebar-settings-menu {
  display: none;
  margin: 0;
  inset: auto;
  position: fixed;
  min-width: 184px;
  padding: var(--space-1);
  border: 1px solid var(--st-border);
  border-radius: calc(var(--radius-sm) + var(--space-1));
  background: var(--st-menu-bg);
  color: var(--st-text);
  box-shadow: var(--st-menu-shadow);
}

.toolbar-overflow-menu {
  min-width: 210px;
}

.toolbar-overflow-menu .segmented,
.sidebar-settings-menu .segmented {
  background: var(--st-well);
}

.sidebar-settings-menu .segmented .btn {
  width: 24px;
  padding: 0;
}

.toolbar-overflow-menu .btn:hover,
.toolbar-overflow-menu .select:hover,
.toolbar-overflow-menu .select:open {
  background: var(--st-menu-hover);
}

.toolbar-overflow-menu:popover-open,
.toolbar-overflow-menu[data-open],
.sidebar-settings-menu:popover-open,
.sidebar-settings-menu[data-open] {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.overflow-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 32px;
  padding: 2px var(--space-2);
  border-radius: var(--radius-sm);
}

.overflow-label {
  font-size: 11px;
  line-height: 16px;
  color: var(--st-text-muted);
  white-space: nowrap;
}

.overflow-control {
  display: inline-flex;
  align-items: center;
}

.toolbar-sep {
  width: 1px;
  height: 16px;
  background: var(--st-border);
  margin: 0 var(--space-1);
  flex-shrink: 0;
}

.segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--radius-md);
  background: var(--st-fill);
}

.segmented .btn {
  height: 24px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--st-text-secondary);
  font-size: 11px;
  line-height: 16px;
}

.segmented .btn:hover {
  color: var(--st-text);
  background: transparent;
}

.segmented .btn[data-active="true"] {
  background: var(--st-surface-elevated);
  color: var(--st-text);
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  height: 28px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--st-text-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 16px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 100ms ease, color 100ms ease;
}

.btn:hover {
  background: var(--st-fill);
  color: var(--st-text);
}

.btn[data-active="true"] {
  background: var(--st-fill-hover);
  color: var(--st-text);
  font-weight: 500;
}

.btn-icon {
  width: 28px;
  padding: 0;
  text-decoration: none;
}

.select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.select-icon {
  position: absolute;
  left: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--st-text-secondary);
  pointer-events: none;
  transition: color 100ms ease;
}

.select-wrap:hover .select-icon,
.select-wrap:has(.select:open) .select-icon {
  color: var(--st-text);
}

.select-wrap[data-has-icon="true"] .select {
  padding-left: 26px;
}

.select-option-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--st-text-secondary);
}

.select-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1px solid var(--st-border-strong);
  flex-shrink: 0;
}

.select {
  -webkit-appearance: none;
  appearance: none;
  height: 28px;
  padding: 0 var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--st-text-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 16px;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.select:hover {
  background: var(--st-fill);
  color: var(--st-text);
}

.select option {
  background: var(--st-menu-bg);
  color: var(--st-text);
}

@supports (appearance: base-select) {
  .select,
  .select::picker(select) {
    appearance: base-select;
  }

  .select {
    display: inline-flex;
    align-items: center;
  }

  .select:open {
    background: var(--st-fill);
    color: var(--st-text);
  }

  .shell:has(.select:open) .canvas-frame {
    pointer-events: none;
  }

  .select::picker-icon {
    display: none;
  }

  .select::picker(select) {
    margin: var(--space-1) 0;
    padding: var(--space-1);
    border: 1px solid var(--st-border);
    border-radius: calc(var(--radius-sm) + var(--space-1));
    background: var(--st-menu-bg);
    color: var(--st-text);
    box-shadow: var(--st-menu-shadow);
    min-width: max(anchor-size(width), 112px);
  }

  .select optgroup {
    margin: 0;
    padding: 0;
  }

  .select legend {
    padding: 4px var(--space-2) 4px;
    font-size: 10px;
    line-height: 14px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--st-text-muted);
    user-select: none;
  }

  .select option {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 28px;
    padding: 0 var(--space-2);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--st-text-secondary);
    font-size: 12px;
    line-height: 16px;
    cursor: pointer;
    transition: background-color 100ms ease, color 100ms ease;
  }

  .select option:hover .select-option-icon,
  .select option:checked .select-option-icon,
  .select:not(:has(option:hover)) option:focus-visible .select-option-icon {
    color: var(--st-text);
  }

  .select option:focus {
    outline: none;
  }

  .select option:checked {
    color: var(--st-text);
    font-weight: 500;
  }

  .select option:hover,
  .select:not(:has(option:hover)) option:focus-visible {
    background: var(--st-menu-hover);
    color: var(--st-text);
    outline: none;
  }

  .select option::checkmark {
    content: "";
    order: 1;
    margin-left: auto;
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    background: var(--st-text-secondary);
    -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") no-repeat center / contain;
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") no-repeat center / contain;
  }
}

.select-chevron {
  position: absolute;
  right: var(--space-1);
  display: inline-flex;
  color: var(--st-text-muted);
  pointer-events: none;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 0 var(--space-2);
  margin-right: var(--space-1);
  height: 24px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--st-fill);
  color: var(--st-text-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 100ms ease, color 100ms ease;
}

.status-pill:hover {
  background: var(--st-fill-hover);
  color: var(--st-text);
}

.status-pill[data-tone="fail"] {
  background: var(--st-error-bg);
  color: var(--st-error-text);
}

.status-pill[data-tone="fail"]:hover {
  background: var(--st-accent-subtle);
  color: var(--st-error-text);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--st-text-muted);
  flex-shrink: 0;
}

.status-dot[data-tone="pass"] {
  background: var(--st-pass);
}

.status-dot[data-tone="fail"] {
  background: var(--st-accent);
}

.viewport-readout {
  display: inline-block;
  width: calc(9ch + var(--space-2));
  flex-shrink: 0;
  color: var(--st-text-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  padding: 0 var(--space-1);
}

/* Canvas Area */
.canvas-area {
  grid-column: 2;
  grid-row: 2;
  display: flex;
  align-items: stretch;
  justify-content: center;
  padding: var(--space-4);
  background: var(--st-well);
  overflow: auto;
  min-width: 0;
  min-height: 0;
}

.canvas-area[data-full="true"] {
  padding: 0;
}

.frame-shell {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  background: #ffffff;
  border: 1px solid var(--st-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  max-width: 100%;
  max-height: 100%;
}

.canvas-area[data-full="true"] .frame-shell {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}

.canvas-frame {
  display: block;
  border: 0;
  width: 100%;
  height: 100%;
  background: transparent;
  color-scheme: light;
}

.canvas-frame[data-dragging="true"],
.shell:has([popover]:popover-open, [popover][data-open]) .canvas-frame {
  pointer-events: none;
}

.resize-handle {
  position: relative;
  width: 8px;
  cursor: ew-resize;
  background: var(--st-surface);
  border-left: 1px solid var(--st-border);
  flex-shrink: 0;
}

.resize-handle::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 2px;
  height: 20px;
  transform: translate(-50%, -50%);
  border-radius: var(--radius-full);
  background: var(--st-border-strong);
}

.resize-handle:hover {
  background: var(--st-fill-hover);
}

.resize-handle:hover::after {
  background: var(--st-accent);
}

.canvas-area[data-full="true"] .resize-handle {
  display: none;
}

/* Inspector */
.inspector {
  grid-column: 3;
  grid-row: 2;
  background: var(--st-surface);
  overflow-y: auto;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
}

.shell > .inspector {
  border-left: 1px solid var(--st-border);
}

.shell[data-inspector="closed"] .inspector {
  display: none;
}

.panel-section {
  padding: var(--space-3);
  border-bottom: 1px solid var(--st-border);
}

.panel-section:last-child {
  border-bottom: 0;
}

.panel-header {
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-2);
}

.panel-title {
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--st-text-muted);
}

.panel-header .btn {
  height: 24px;
  padding: 0 var(--space-2);
  font-size: 11px;
  line-height: 16px;
}

.panel-header .btn-icon {
  width: 24px;
  padding: 0;
  margin-right: -5px;
}

.controls-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-2);
}

.control-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  align-items: center;
  gap: var(--space-2);
  min-height: 28px;
}

.control-label {
  color: var(--st-text-secondary);
  font-size: 11px;
  line-height: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.control-row .select-wrap {
  width: 100%;
}

.control-row .select {
  width: 100%;
  padding: 0 var(--space-5) 0 var(--space-2);
  background: var(--st-fill);
  color: var(--st-text);
}

.control-row .select:hover {
  background: var(--st-fill-hover);
}

.control-row .select:focus,
.control-row .select:open {
  outline: none;
  background: var(--st-surface-elevated);
  border-color: var(--st-border-strong);
}

.input {
  width: 100%;
  height: 28px;
  padding: 0 var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--st-fill);
  color: var(--st-text);
  font: inherit;
  font-size: 12px;
  line-height: 16px;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.input:hover {
  background: var(--st-fill-hover);
}

.input:focus {
  outline: none;
  background: var(--st-surface-elevated);
  border-color: var(--st-border-strong);
}

.input[type="number"] {
  -moz-appearance: textfield;
  appearance: textfield;
}

.input[type="number"]::-webkit-inner-spin-button,
.input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.range-group {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.range-group .input {
  width: 48px;
  flex-shrink: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
  padding: 0 var(--space-1);
}

.input-range {
  -webkit-appearance: none;
  appearance: none;
  flex: 1;
  min-width: 0;
  height: 4px;
  border-radius: var(--radius-full);
  background: var(--st-fill-hover);
  cursor: pointer;
}

.input-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: var(--radius-full);
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.18);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
  cursor: pointer;
}

.input-range::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: var(--radius-full);
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.18);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
  cursor: pointer;
}

.check-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  align-items: center;
  gap: var(--space-2);
  min-height: 28px;
  cursor: pointer;
}

.check-control {
  display: flex;
  justify-content: flex-end;
}

.switch {
  appearance: none;
  position: relative;
  width: 28px;
  height: 16px;
  margin: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--st-border-strong);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 120ms ease;
}

.switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: var(--radius-full);
  background: var(--st-surface-elevated);
  transition: transform 120ms ease;
}

.switch:checked {
  background: var(--st-text);
}

.switch:checked::after {
  transform: translateX(12px);
}

.empty-note {
  color: var(--st-text-muted);
  font-size: 12px;
  line-height: 16px;
  margin: 0;
}

.diag-meta {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.diag-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: 20px;
  font-size: 11px;
  line-height: 16px;
}

.diag-row-label {
  color: var(--st-text-muted);
}

.diag-row-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--st-text-secondary);
}

.diag-error {
  margin-top: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--st-error-border);
  background: var(--st-error-bg);
  color: var(--st-error-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 16px;
  word-break: break-word;
}

.diag-error details {
  margin-top: var(--space-1);
}

.diag-error summary {
  cursor: pointer;
  font-size: 11px;
  line-height: 16px;
  opacity: 0.85;
}

.diag-stack {
  margin: var(--space-1) 0 0;
  white-space: pre-wrap;
  color: var(--st-error-text);
  opacity: 0.85;
  font-size: 11px;
  line-height: 16px;
}

.fatal-error {
  padding: var(--space-5);
  margin: var(--space-5);
  border: 1px solid var(--st-error-border);
  border-radius: var(--radius-md);
  background: var(--st-error-bg);
  color: var(--st-error-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
}
`;function pr(e,t,n,r,i){let a=i.document;if(n.duplicates.length>0){let t=n.duplicates.map(e=>`Duplicate stage ID "${e.id}" from:
  - ${e.files.join(`
  - `)}`).join(`

`);if(e){let n=e.shadowRoot??e.attachShadow({mode:`open`});n.innerHTML=``;let r=a.createElement(`style`);r.textContent=fr;let i=a.createElement(`div`);i.className=`fatal-error`,i.textContent=t,n.append(r,i)}throw Error(t)}let o=Vn(t,n,r,i);if(i.__EMBRA_STAGE__=o.api,e){let t=a.body,r=t.style.margin,i=t.style.overflow;t.style.margin=`0`,t.style.overflow=`hidden`,o.scope.use(()=>{t.style.margin=r,t.style.overflow=i});let s=e.shadowRoot??e.attachShadow({mode:`open`});s.innerHTML=``;let c=a.createElement(`style`);c.textContent=fr;let l=a.createElement(`div`);s.append(c,l),o.scope.use(Ze(l,dr({entries:n.entries,store:o}))),o.startBackgroundDiscovery()}return o.api}function mr(e,t){return typeof e==`string`?t.querySelector(e):e??null}function hr(e){return{config:e,async mount(t=null,n=window){let r=mr(t,n.document),i=Xt(n.location.search),a=qt(e.stages,e.root),o=Object.keys(i.globalsRaw).length>0?i.globalsRaw:void 0;return i.mode===`check`?bn(r,e,{stage:i.stage??void 0,filter:i.filter??void 0,globals:o,width:i.width??void 0,height:i.height??void 0,timeoutMs:e.timeoutMs},n):i.mode===`canvas`?ln(r,e,a,i,{list:()=>vn(e,void 0,o,e.timeoutMs,n),check:t=>yn(e,t,n)},n):pr(r,e,a,i,n)}}}var gr=e=>()=>Z(`span`,{className:`select-swatch`,style:{background:e},attrs:{"aria-hidden":`true`}}),_r=[{id:`default`,label:`Default`,icon:`swatch`},{id:`light`,label:`Light`,value:`#ffffff`,icon:gr(`#ffffff`)},{id:`dark`,label:`Dark`,value:`#161616`,icon:gr(`#161616`)},{id:`grid`,label:`Grid`,grid:!0,icon:`grid`}];function vr(e,t){let n=Array.isArray(e),r=n?e:_r,i=n?t:e,a=r.map(e=>({...e,label:e.label??e.id})),o=i?.id??`bg`,s=i?.initial??a[0].id,c=i?.label??`Background`,l=new Map;for(let e of a)l.set(e.id,e);let u=a.length===2&&!a[0].grid&&!a[0].value&&a[1].grid===!0;return xt({id:o,label:c,...i?.priority===void 0?{}:{priority:i.priority},initial:s,parse:e=>typeof e==`string`&&l.has(e)?{ok:!0,value:e}:{ok:!1},apply:(e,t)=>{let n=l.get(e),r=t.document.body;if(!n||!r||!n.grid&&!n.value)return;let i=r.style.background,a=r.style.backgroundColor,o=r.style.backgroundImage,s=r.style.backgroundSize,c=r.style.backgroundPosition;if(n.grid){let e=n.gridSize??16,t=e/2,i=n.value?`rgba(128, 128, 128, 0.16)`:`rgba(0, 0, 0, 0.06)`;r.style.backgroundColor=n.value??`#ffffff`,r.style.backgroundImage=`linear-gradient(45deg, ${i} 25%, transparent 25%), linear-gradient(-45deg, ${i} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${i} 75%), linear-gradient(-45deg, transparent 75%, ${i} 75%)`,r.style.backgroundSize=`${e}px ${e}px`,r.style.backgroundPosition=`0 0, 0 ${t}px, ${t}px -${t}px, -${t}px 0`}else r.style.background=n.value;return()=>{r.style.background=i,r.style.backgroundColor=a,r.style.backgroundImage=o,r.style.backgroundSize=s,r.style.backgroundPosition=c}},render:e=>{if(u){let[t,n]=a,r=n.icon===void 0?i?.icon===void 0?`grid`:i.icon:n.icon,o=G(e.value$,e=>e===n.id),s=G(o,e=>`${c}: ${e?n.label:t.label}`);return e.ui.toggle({pressed$:o,...r===null?{label:n.label}:{icon:r},ariaLabel:c,title:s,onToggle:()=>e.set(o.get()?t.id:n.id)})}let t=i?.icon===void 0?`swatch`:i.icon;return e.ui.select({value$:e.value$,heading:c,icon:t,options:a.map(e=>({value:e.id,label:e.label,...e.icon===void 0?{}:{icon:e.icon}})),ariaLabel:c,title:c,onChange:e.set})}})}var yr=[{value:`ltr`,label:`LTR`},{value:`rtl`,label:`RTL`}];function br(e){let t=e?.id??`dir`,n=e?.initial??`ltr`,r=e?.label??`Direction`;return xt({id:t,label:r,...e?.priority===void 0?{}:{priority:e.priority},initial:n,parse:e=>e===`ltr`||e===`rtl`?{ok:!0,value:e}:{ok:!1},apply:(e,t)=>{let n=t.document.documentElement;return n.setAttribute(`dir`,e),()=>{n.getAttribute(`dir`)===e&&n.removeAttribute(`dir`)}},render:t=>t.ui.select({value$:t.value$,heading:r,icon:e?.icon===void 0?`arrow-left-right`:e.icon,options:yr,ariaLabel:r,title:r,onChange:t.set})})}var xr=[{id:`light`,label:`Light`,icon:`sun`},{id:`dark`,label:`Dark`,icon:`moon`}],Sr=[{id:`auto`,label:`Auto`,icon:`eclipse`,light:`light`,dark:`dark`},...xr];function Cr(e){return typeof e==`string`?{kind:`theme`,id:e,label:e}:`light`in e&&`dark`in e?{kind:`auto`,id:e.id,label:e.label??e.id,...e.icon===void 0?{}:{icon:e.icon},light:e.light,dark:e.dark}:{kind:`theme`,...e,label:e.label??e.id}}function wr(e,t){let n=Array.isArray(e),r=n?t:e,i=(n?e:r?.auto?Sr:xr).map(Cr),a=r?.id??`theme`,o=r?.initial??i[0].id,s=r?.label??`Theme`,c=r?.attr===void 0?`data-theme`:r.attr,l=r?.classPrefix,u=r?.colorScheme??!0,d=new Map;for(let e of i)d.set(e.id,e);let f=e=>{let t=d.get(e);return t?.kind===`theme`?t:void 0},p=(e,t)=>{let n=d.get(e);if(n)return n.kind===`theme`?n:f(t?n.dark:n.light)},m=async(e,t)=>{let n=t.document.documentElement;c!==null&&n.setAttribute(c,e.id);let i=[];if(e.attrs)for(let[t,r]of Object.entries(e.attrs))i.push([t,n.getAttribute(t)]),n.setAttribute(t,r);let a=[];if(l!==void 0&&a.push(`${l}${e.id}`),e.className){let t=e.className.trim();t&&a.push(...t.split(/\s+/))}for(let e of a)n.classList.add(e);let o=e.colorScheme===void 0?u&&(e.id===`light`||e.id===`dark`)?e.id:null:e.colorScheme,s=n.style.colorScheme;o!==null&&(n.style.colorScheme=o),e.load&&await e.load();let d=await e.apply?.(t),f=await r?.apply?.(e.id,t);return()=>{f?.(),d?.(),o!==null&&(n.style.colorScheme=s);for(let e of a)n.classList.remove(e);for(let e=i.length-1;e>=0;e--){let[t,r]=i[e];r===null?n.removeAttribute(t):n.setAttribute(t,r)}c!==null&&n.getAttribute(c)===e.id&&n.removeAttribute(c)}},h=i.some(e=>e.kind===`theme`&&e.load!==void 0);return xt({id:a,label:s,...r?.priority===void 0?{}:{priority:r.priority},initial:o,...h?{reload:(e,t,n)=>{let r=n.colorScheme===`dark`,i=p(e,r),a=p(t,r);return i?.load!==void 0&&i.load!==a?.load}}:{},parse:e=>typeof e==`string`&&d.has(e)?{ok:!0,value:e}:{ok:!1},apply:async(e,t)=>{let n=d.get(e);if(!n)return;if(n.kind===`theme`)return m(n,t);let r=f(t.colorScheme$.get()===`dark`?n.dark:n.light),i=r?await m(r,t):void 0,a=!1,o=0,s=t.colorScheme$.subscribe(e=>{let s=f(e===`dark`?n.dark:n.light);if(s===r||(i?.(),i=void 0,r=s,!s))return;let c=++o;m(s,t).then(e=>{a||c!==o?e():i=e})},{sync:!0,immediate:!1});return()=>{a=!0,o+=1,s(),i?.(),i=void 0}},render:e=>{let t=r?.icon===void 0?`eclipse`:r.icon;return e.ui.select({value$:e.value$,heading:s,icon:t,options:i.map(e=>({value:e.id,label:e.label,...e.icon===void 0?{}:{icon:e.icon}})),ariaLabel:s,title:s,onChange:e.set})}})}var Tr=[{label:`Full`,width:null},{label:`375`,width:375},{label:`768`,width:768},{label:`1024`,width:1024}];function Er(e){let t=e?.id??`viewport`,n=e?.label??`Viewport`,r=e?.priority??10,i=e?.showReadout??!0,a=e?.presets?e.presets.map(e=>typeof e==`number`?{label:String(e),width:e}:e):Tr,o=new Map;for(let e of a)o.set(e.width,e);let s=a.map(e=>({value:e.width,label:e.label}));return xt({id:t,label:n,priority:r,render:t=>Y(r=>{let a=G(t.status$,e=>e.viewport.width>0?`${e.viewport.width}\xD7${e.viewport.height}`:`—`);return r.h(`div`,{className:`toolbar-group`},r.h(t.ui.segmented({value$:t.viewportWidth$,options:s,heading:n,icon:e?.icon===void 0?`monitor`:e.icon,ariaLabel:n,compact:t.compact$,customLabel:e=>e===null?`Full`:String(e),onChange:e=>{let n=o.get(e);t.setViewport(e,n?.height)}})),i?r.h(t.ui.readout(a)):null)})})}var Dr=new URL(`logo-DQ_f_EeF.svg`,import.meta.url).href,Or=`modulepreload`,kr=function(e,t){return new URL(e,t).href},Ar={},jr={},Mr=function(e){return e.pathname.endsWith(`.css`)},Nr=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},$=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=kr(t,n);let r=s(t),i=Mr(r);return Nr(Ar,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?jr[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:Or,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete jr[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(jr[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},Pr=Object.assign({"./overlay.stage.ts":()=>$(()=>import(`./overlay.stage-DLRxJBwj.js`),__vite__mapDeps([0,1,2]),import.meta.url),"./primitives/focus-aria.stage.ts":()=>$(()=>import(`./focus-aria.stage-BuBpgJ7q.js`),__vite__mapDeps([3,2]),import.meta.url),"./resizable.stage.ts":()=>$(()=>import(`./resizable.stage-BuskqYS-.js`),__vite__mapDeps([4,1,2]),import.meta.url),"./scroll-area.stage.ts":()=>$(()=>import(`./scroll-area.stage-BfsD0KJw.js`),__vite__mapDeps([5,1,2]),import.meta.url),"./split-view.stage.ts":()=>$(()=>import(`./split-view.stage-itV4IBcQ.js`),__vite__mapDeps([6,1,2]),import.meta.url),"./tooltip.stage.ts":()=>$(()=>import(`./tooltip.stage-DrzanDJO.js`),__vite__mapDeps([7,1,2]),import.meta.url),"./virtual-list.stage.ts":()=>$(()=>import(`./virtual-list.stage-BcLYrR0_.js`),__vite__mapDeps([8,1,2]),import.meta.url),"./virtual-tree.stage.ts":()=>$(()=>import(`./virtual-tree.stage-CTOuIKPt.js`),__vite__mapDeps([9,1,2]),import.meta.url)}),Fr=async()=>{await Promise.all([$(()=>Promise.resolve({}),__vite__mapDeps([10]),import.meta.url),$(()=>Promise.resolve({}),__vite__mapDeps([11]),import.meta.url)])};hr({brand:{title:`@embra/ui`,logo:Dr,href:`../`},stages:Pr,toolbar:{start:[[wr([{id:`auto`,label:`Auto`,icon:`eclipse`,light:`light`,dark:`dark`},{id:`light`,label:`Light`,icon:`sun`,load:Fr},{id:`dark`,label:`Dark`,icon:`moon`,load:Fr},{id:`unstyled`,label:`Unstyled`,icon:`ban`}]),vr([{id:`default`,label:`Default`},{id:`grid`,label:`Grid`,grid:!0}])],[br()]],center:[Er()]}}).mount(`#app`);export{U as S,h as _,Z as a,H as b,Ze as c,Y as d,Xe as f,je as g,ke as h,X as i,st as l,we as m,xn as n,Ne as o,rt as p,He as r,J as s,ft as t,ot as u,W as v,ce as x,G as y};