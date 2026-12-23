(()=>{var xe=globalThis,$e=xe.ShadowRoot&&(xe.ShadyCSS===void 0||xe.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Je=Symbol(),Zo=new WeakMap,Yt=class{constructor(e,o,r){if(this._$cssResult$=!0,r!==Je)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=o}get styleSheet(){let e=this.o,o=this.t;if($e&&e===void 0){let r=o!==void 0&&o.length===1;r&&(e=Zo.get(o)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&Zo.set(o,e))}return e}toString(){return this.cssText}},Jo=t=>new Yt(typeof t=="string"?t:t+"",void 0,Je),M=(t,...e)=>{let o=t.length===1?t[0]:e.reduce((r,i,s)=>r+(n=>{if(n._$cssResult$===!0)return n.cssText;if(typeof n=="number")return n;throw Error("Value passed to 'css' function must be a 'css' function result: "+n+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+t[s+1],t[0]);return new Yt(o,t,Je)},Qo=(t,e)=>{if($e)t.adoptedStyleSheets=e.map(o=>o instanceof CSSStyleSheet?o:o.styleSheet);else for(let o of e){let r=document.createElement("style"),i=xe.litNonce;i!==void 0&&r.setAttribute("nonce",i),r.textContent=o.cssText,t.appendChild(r)}},Qe=$e?t=>t:t=>t instanceof CSSStyleSheet?(e=>{let o="";for(let r of e.cssRules)o+=r.cssText;return Jo(o)})(t):t;var{is:rs,defineProperty:is,getOwnPropertyDescriptor:ss,getOwnPropertyNames:ns,getOwnPropertySymbols:as,getPrototypeOf:ls}=Object,ke=globalThis,tr=ke.trustedTypes,cs=tr?tr.emptyScript:"",us=ke.reactiveElementPolyfillSupport,Xt=(t,e)=>t,bt={toAttribute(t,e){switch(e){case Boolean:t=t?cs:null;break;case Object:case Array:t=t==null?t:JSON.stringify(t)}return t},fromAttribute(t,e){let o=t;switch(e){case Boolean:o=t!==null;break;case Number:o=t===null?null:Number(t);break;case Object:case Array:try{o=JSON.parse(t)}catch{o=null}}return o}},Ce=(t,e)=>!rs(t,e),er={attribute:!0,type:String,converter:bt,reflect:!1,useDefault:!1,hasChanged:Ce};Symbol.metadata??=Symbol("metadata"),ke.litPropertyMetadata??=new WeakMap;var ut=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,o=er){if(o.state&&(o.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((o=Object.create(o)).wrapped=!0),this.elementProperties.set(e,o),!o.noAccessor){let r=Symbol(),i=this.getPropertyDescriptor(e,r,o);i!==void 0&&is(this.prototype,e,i)}}static getPropertyDescriptor(e,o,r){let{get:i,set:s}=ss(this.prototype,e)??{get(){return this[o]},set(n){this[o]=n}};return{get:i,set(n){let a=i?.call(this);s?.call(this,n),this.requestUpdate(e,a,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??er}static _$Ei(){if(this.hasOwnProperty(Xt("elementProperties")))return;let e=ls(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(Xt("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Xt("properties"))){let o=this.properties,r=[...ns(o),...as(o)];for(let i of r)this.createProperty(i,o[i])}let e=this[Symbol.metadata];if(e!==null){let o=litPropertyMetadata.get(e);if(o!==void 0)for(let[r,i]of o)this.elementProperties.set(r,i)}this._$Eh=new Map;for(let[o,r]of this.elementProperties){let i=this._$Eu(o,r);i!==void 0&&this._$Eh.set(i,o)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let o=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let i of r)o.unshift(Qe(i))}else e!==void 0&&o.push(Qe(e));return o}static _$Eu(e,o){let r=o.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,o=this.constructor.elementProperties;for(let r of o.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Qo(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,o,r){this._$AK(e,r)}_$ET(e,o){let r=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,r);if(i!==void 0&&r.reflect===!0){let s=(r.converter?.toAttribute!==void 0?r.converter:bt).toAttribute(o,r.type);this._$Em=e,s==null?this.removeAttribute(i):this.setAttribute(i,s),this._$Em=null}}_$AK(e,o){let r=this.constructor,i=r._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let s=r.getPropertyOptions(i),n=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:bt;this._$Em=i;let a=n.fromAttribute(o,s.type);this[i]=a??this._$Ej?.get(i)??a,this._$Em=null}}requestUpdate(e,o,r,i=!1,s){if(e!==void 0){let n=this.constructor;if(i===!1&&(s=this[e]),r??=n.getPropertyOptions(e),!((r.hasChanged??Ce)(s,o)||r.useDefault&&r.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(n._$Eu(e,r))))return;this.C(e,o,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,o,{useDefault:r,reflect:i,wrapped:s},n){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,n??o??this[e]),s!==!0||n!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(o=void 0),this._$AL.set(e,o)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(o){Promise.reject(o)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,s]of this._$Ep)this[i]=s;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[i,s]of r){let{wrapped:n}=s,a=this[i];n!==!0||this._$AL.has(i)||a===void 0||this.C(i,void 0,s,a)}}let e=!1,o=this._$AL;try{e=this.shouldUpdate(o),e?(this.willUpdate(o),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(o)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(o)}willUpdate(e){}_$AE(e){this._$EO?.forEach(o=>o.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(o=>this._$ET(o,this[o])),this._$EM()}updated(e){}firstUpdated(e){}};ut.elementStyles=[],ut.shadowRootOptions={mode:"open"},ut[Xt("elementProperties")]=new Map,ut[Xt("finalized")]=new Map,us?.({ReactiveElement:ut}),(ke.reactiveElementVersions??=[]).push("2.1.2");var eo=globalThis,or=t=>t,Ae=eo.trustedTypes,rr=Ae?Ae.createPolicy("lit-html",{createHTML:t=>t}):void 0,oo="$lit$",ht=`lit$${Math.random().toFixed(9).slice(2)}$`,ro="?"+ht,hs=`<${ro}>`,Ct=document,Jt=()=>Ct.createComment(""),Qt=t=>t===null||typeof t!="object"&&typeof t!="function",io=Array.isArray,cr=t=>io(t)||typeof t?.[Symbol.iterator]=="function",to=`[ 	
\f\r]`,Zt=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,ir=/-->/g,sr=/>/g,$t=RegExp(`>|${to}(?:([^\\s"'>=/]+)(${to}*=${to}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),nr=/'/g,ar=/"/g,ur=/^(?:script|style|textarea|title)$/i,so=t=>(e,...o)=>({_$litType$:t,strings:e,values:o}),C=so(1),hr=so(2),dr=so(3),F=Symbol.for("lit-noChange"),P=Symbol.for("lit-nothing"),lr=new WeakMap,kt=Ct.createTreeWalker(Ct,129);function pr(t,e){if(!io(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return rr!==void 0?rr.createHTML(e):e}var fr=(t,e)=>{let o=t.length-1,r=[],i,s=e===2?"<svg>":e===3?"<math>":"",n=Zt;for(let a=0;a<o;a++){let l=t[a],u,p,d=-1,m=0;for(;m<l.length&&(n.lastIndex=m,p=n.exec(l),p!==null);)m=n.lastIndex,n===Zt?p[1]==="!--"?n=ir:p[1]!==void 0?n=sr:p[2]!==void 0?(ur.test(p[2])&&(i=RegExp("</"+p[2],"g")),n=$t):p[3]!==void 0&&(n=$t):n===$t?p[0]===">"?(n=i??Zt,d=-1):p[1]===void 0?d=-2:(d=n.lastIndex-p[2].length,u=p[1],n=p[3]===void 0?$t:p[3]==='"'?ar:nr):n===ar||n===nr?n=$t:n===ir||n===sr?n=Zt:(n=$t,i=void 0);let f=n===$t&&t[a+1].startsWith("/>")?" ":"";s+=n===Zt?l+hs:d>=0?(r.push(u),l.slice(0,d)+oo+l.slice(d)+ht+f):l+ht+(d===-2?a:f)}return[pr(t,s+(t[o]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},te=class t{constructor({strings:e,_$litType$:o},r){let i;this.parts=[];let s=0,n=0,a=e.length-1,l=this.parts,[u,p]=fr(e,o);if(this.el=t.createElement(u,r),kt.currentNode=this.el.content,o===2||o===3){let d=this.el.content.firstChild;d.replaceWith(...d.childNodes)}for(;(i=kt.nextNode())!==null&&l.length<a;){if(i.nodeType===1){if(i.hasAttributes())for(let d of i.getAttributeNames())if(d.endsWith(oo)){let m=p[n++],f=i.getAttribute(d).split(ht),g=/([.?@])?(.*)/.exec(m);l.push({type:1,index:s,name:g[2],strings:f,ctor:g[1]==="."?Ee:g[1]==="?"?Te:g[1]==="@"?Re:St}),i.removeAttribute(d)}else d.startsWith(ht)&&(l.push({type:6,index:s}),i.removeAttribute(d));if(ur.test(i.tagName)){let d=i.textContent.split(ht),m=d.length-1;if(m>0){i.textContent=Ae?Ae.emptyScript:"";for(let f=0;f<m;f++)i.append(d[f],Jt()),kt.nextNode(),l.push({type:2,index:++s});i.append(d[m],Jt())}}}else if(i.nodeType===8)if(i.data===ro)l.push({type:2,index:s});else{let d=-1;for(;(d=i.data.indexOf(ht,d+1))!==-1;)l.push({type:7,index:s}),d+=ht.length-1}s++}}static createElement(e,o){let r=Ct.createElement("template");return r.innerHTML=e,r}};function At(t,e,o=t,r){if(e===F)return e;let i=r!==void 0?o._$Co?.[r]:o._$Cl,s=Qt(e)?void 0:e._$litDirective$;return i?.constructor!==s&&(i?._$AO?.(!1),s===void 0?i=void 0:(i=new s(t),i._$AT(t,o,r)),r!==void 0?(o._$Co??=[])[r]=i:o._$Cl=i),i!==void 0&&(e=At(t,i._$AS(t,e.values),i,r)),e}var Se=class{constructor(e,o){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=o}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:o},parts:r}=this._$AD,i=(e?.creationScope??Ct).importNode(o,!0);kt.currentNode=i;let s=kt.nextNode(),n=0,a=0,l=r[0];for(;l!==void 0;){if(n===l.index){let u;l.type===2?u=new Bt(s,s.nextSibling,this,e):l.type===1?u=new l.ctor(s,l.name,l.strings,this,e):l.type===6&&(u=new Me(s,this,e)),this._$AV.push(u),l=r[++a]}n!==l?.index&&(s=kt.nextNode(),n++)}return kt.currentNode=Ct,i}p(e){let o=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,o),o+=r.strings.length-2):r._$AI(e[o])),o++}},Bt=class t{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,o,r,i){this.type=2,this._$AH=P,this._$AN=void 0,this._$AA=e,this._$AB=o,this._$AM=r,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,o=this._$AM;return o!==void 0&&e?.nodeType===11&&(e=o.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,o=this){e=At(this,e,o),Qt(e)?e===P||e==null||e===""?(this._$AH!==P&&this._$AR(),this._$AH=P):e!==this._$AH&&e!==F&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):cr(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==P&&Qt(this._$AH)?this._$AA.nextSibling.data=e:this.T(Ct.createTextNode(e)),this._$AH=e}$(e){let{values:o,_$litType$:r}=e,i=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=te.createElement(pr(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===i)this._$AH.p(o);else{let s=new Se(i,this),n=s.u(this.options);s.p(o),this.T(n),this._$AH=s}}_$AC(e){let o=lr.get(e.strings);return o===void 0&&lr.set(e.strings,o=new te(e)),o}k(e){io(this._$AH)||(this._$AH=[],this._$AR());let o=this._$AH,r,i=0;for(let s of e)i===o.length?o.push(r=new t(this.O(Jt()),this.O(Jt()),this,this.options)):r=o[i],r._$AI(s),i++;i<o.length&&(this._$AR(r&&r._$AB.nextSibling,i),o.length=i)}_$AR(e=this._$AA.nextSibling,o){for(this._$AP?.(!1,!0,o);e!==this._$AB;){let r=or(e).nextSibling;or(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},St=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,o,r,i,s){this.type=1,this._$AH=P,this._$AN=void 0,this.element=e,this.name=o,this._$AM=i,this.options=s,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=P}_$AI(e,o=this,r,i){let s=this.strings,n=!1;if(s===void 0)e=At(this,e,o,0),n=!Qt(e)||e!==this._$AH&&e!==F,n&&(this._$AH=e);else{let a=e,l,u;for(e=s[0],l=0;l<s.length-1;l++)u=At(this,a[r+l],o,l),u===F&&(u=this._$AH[l]),n||=!Qt(u)||u!==this._$AH[l],u===P?e=P:e!==P&&(e+=(u??"")+s[l+1]),this._$AH[l]=u}n&&!i&&this.j(e)}j(e){e===P?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Ee=class extends St{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===P?void 0:e}},Te=class extends St{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==P)}},Re=class extends St{constructor(e,o,r,i,s){super(e,o,r,i,s),this.type=5}_$AI(e,o=this){if((e=At(this,e,o,0)??P)===F)return;let r=this._$AH,i=e===P&&r!==P||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,s=e!==P&&(r===P||i);i&&this.element.removeEventListener(this.name,this,r),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},Me=class{constructor(e,o,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=o,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){At(this,e)}},mr={M:oo,P:ht,A:ro,C:1,L:fr,R:Se,D:cr,V:At,I:Bt,H:St,N:Te,U:Re,B:Ee,F:Me},ds=eo.litHtmlPolyfillSupport;ds?.(te,Bt),(eo.litHtmlVersions??=[]).push("3.3.3");var gr=(t,e,o)=>{let r=o?.renderBefore??e,i=r._$litPart$;if(i===void 0){let s=o?.renderBefore??null;r._$litPart$=i=new Bt(e.insertBefore(Jt(),s),s,void 0,o??{})}return i._$AI(t),i};var no=globalThis,vt=class extends ut{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let o=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=gr(o,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return F}};vt._$litElement$=!0,vt.finalized=!0,no.litElementHydrateSupport?.({LitElement:vt});var ps=no.litElementPolyfillSupport;ps?.({LitElement:vt});(no.litElementVersions??=[]).push("4.2.2");var br=M`
  :host(:not(:focus-within)) {
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    clip: rect(0 0 0 0) !important;
    clip-path: inset(50%) !important;
    border: none !important;
    overflow: hidden !important;
    white-space: nowrap !important;
    padding: 0 !important;
  }
`;var D=M`
  :host {
    box-sizing: border-box;
  }

  :host *,
  :host *::before,
  :host *::after {
    box-sizing: inherit;
  }

  [hidden] {
    display: none !important;
  }
`;var wr=Object.defineProperty,fs=Object.defineProperties,ms=Object.getOwnPropertyDescriptor,gs=Object.getOwnPropertyDescriptors,vr=Object.getOwnPropertySymbols,bs=Object.prototype.hasOwnProperty,vs=Object.prototype.propertyIsEnumerable,ao=(t,e)=>(e=Symbol[t])?e:Symbol.for("Symbol."+t),lo=t=>{throw TypeError(t)},yr=(t,e,o)=>e in t?wr(t,e,{enumerable:!0,configurable:!0,writable:!0,value:o}):t[e]=o,G=(t,e)=>{for(var o in e||(e={}))bs.call(e,o)&&yr(t,o,e[o]);if(vr)for(var o of vr(e))vs.call(e,o)&&yr(t,o,e[o]);return t},yt=(t,e)=>fs(t,gs(e)),c=(t,e,o,r)=>{for(var i=r>1?void 0:r?ms(e,o):e,s=t.length-1,n;s>=0;s--)(n=t[s])&&(i=(r?n(e,o,i):n(i))||i);return r&&i&&wr(e,o,i),i},_r=(t,e,o)=>e.has(t)||lo("Cannot "+o),xr=(t,e,o)=>(_r(t,e,"read from private field"),o?o.call(t):e.get(t)),$r=(t,e,o)=>e.has(t)?lo("Cannot add the same private member more than once"):e instanceof WeakSet?e.add(t):e.set(t,o),kr=(t,e,o,r)=>(_r(t,e,"write to private field"),r?r.call(t,o):e.set(t,o),o),ys=function(t,e){this[0]=t,this[1]=e},Cr=t=>{var e=t[ao("asyncIterator")],o=!1,r,i={};return e==null?(e=t[ao("iterator")](),r=s=>i[s]=n=>e[s](n)):(e=e.call(t),r=s=>i[s]=n=>{if(o){if(o=!1,s==="throw")throw n;return n}return o=!0,{done:!1,value:new ys(new Promise(a=>{var l=e[s](n);l instanceof Object||lo("Object expected"),a(l)}),1)}}),i[ao("iterator")]=()=>i,r("next"),"throw"in e?r("throw"):i.throw=s=>{throw s},"return"in e&&r("return"),i};var ws={attribute:!0,type:String,converter:bt,reflect:!1,hasChanged:Ce},_s=(t=ws,e,o)=>{let{kind:r,metadata:i}=o,s=globalThis.litPropertyMetadata.get(i);if(s===void 0&&globalThis.litPropertyMetadata.set(i,s=new Map),r==="setter"&&((t=Object.create(t)).wrapped=!0),s.set(o.name,t),r==="accessor"){let{name:n}=o;return{set(a){let l=e.get.call(this);e.set.call(this,a),this.requestUpdate(n,l,t,!0,a)},init(a){return a!==void 0&&this.C(n,void 0,t,a),a}}}if(r==="setter"){let{name:n}=o;return function(a){let l=this[n];e.call(this,a),this.requestUpdate(n,l,t,!0,a)}}throw Error("Unsupported decorator location: "+r)};function h(t){return(e,o)=>typeof o=="object"?_s(t,e,o):((r,i,s)=>{let n=i.hasOwnProperty(s);return i.constructor.createProperty(s,r),n?Object.getOwnPropertyDescriptor(i,s):void 0})(t,e,o)}function B(t){return h({...t,state:!0,attribute:!1})}function Ar(t){return(e,o)=>{let r=typeof e=="function"?e:e[o];Object.assign(r,t)}}var Et=(t,e,o)=>(o.configurable=!0,o.enumerable=!0,Reflect.decorate&&typeof e!="object"&&Object.defineProperty(t,e,o),o);function N(t,e){return(o,r,i)=>{let s=n=>n.renderRoot?.querySelector(t)??null;if(e){let{get:n,set:a}=typeof r=="object"?o:i??(()=>{let l=Symbol();return{get(){return this[l]},set(u){this[l]=u}}})();return Et(o,r,{get(){let l=n.call(this);return l===void 0&&(l=s(this),(l!==null||this.hasUpdated)&&a.call(this,l)),l}})}return Et(o,r,{get(){return s(this)}})}}var Oe,L=class extends vt{constructor(){super(),$r(this,Oe,!1),this.initialReflectedProperties=new Map,Object.entries(this.constructor.dependencies).forEach(([t,e])=>{this.constructor.define(t,e)})}emit(t,e){let o=new CustomEvent(t,G({bubbles:!0,cancelable:!1,composed:!0,detail:{}},e));return this.dispatchEvent(o),o}static define(t,e=this,o={}){let r=customElements.get(t);if(!r){try{customElements.define(t,e,o)}catch{customElements.define(t,class extends e{},o)}return}let i=" (unknown version)",s=i;"version"in e&&e.version&&(i=" v"+e.version),"version"in r&&r.version&&(s=" v"+r.version),!(i&&s&&i===s)&&console.warn(`Attempted to register <${t}>${i}, but <${t}>${s} has already been registered.`)}attributeChangedCallback(t,e,o){xr(this,Oe)||(this.constructor.elementProperties.forEach((r,i)=>{r.reflect&&this[i]!=null&&this.initialReflectedProperties.set(i,this[i])}),kr(this,Oe,!0)),super.attributeChangedCallback(t,e,o)}willUpdate(t){super.willUpdate(t),this.initialReflectedProperties.forEach((e,o)=>{t.has(o)&&this[o]==null&&(this[o]=e)})}};Oe=new WeakMap;L.version="2.20.1";L.dependencies={};c([h()],L.prototype,"dir",2);c([h()],L.prototype,"lang",2);var co=class extends L{render(){return C` <slot></slot> `}};co.styles=[D,br];var Sr=M`
  :host {
    display: block;
  }

  .input {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: stretch;
    justify-content: start;
    position: relative;
    width: 100%;
    font-family: var(--sl-input-font-family);
    font-weight: var(--sl-input-font-weight);
    letter-spacing: var(--sl-input-letter-spacing);
    vertical-align: middle;
    overflow: hidden;
    cursor: text;
    transition:
      var(--sl-transition-fast) color,
      var(--sl-transition-fast) border,
      var(--sl-transition-fast) box-shadow,
      var(--sl-transition-fast) background-color;
  }

  /* Standard inputs */
  .input--standard {
    background-color: var(--sl-input-background-color);
    border: solid var(--sl-input-border-width) var(--sl-input-border-color);
  }

  .input--standard:hover:not(.input--disabled) {
    background-color: var(--sl-input-background-color-hover);
    border-color: var(--sl-input-border-color-hover);
  }

  .input--standard.input--focused:not(.input--disabled) {
    background-color: var(--sl-input-background-color-focus);
    border-color: var(--sl-input-border-color-focus);
    box-shadow: 0 0 0 var(--sl-focus-ring-width) var(--sl-input-focus-ring-color);
  }

  .input--standard.input--focused:not(.input--disabled) .input__control {
    color: var(--sl-input-color-focus);
  }

  .input--standard.input--disabled {
    background-color: var(--sl-input-background-color-disabled);
    border-color: var(--sl-input-border-color-disabled);
    opacity: 0.5;
    cursor: not-allowed;
  }

  .input--standard.input--disabled .input__control {
    color: var(--sl-input-color-disabled);
  }

  .input--standard.input--disabled .input__control::placeholder {
    color: var(--sl-input-placeholder-color-disabled);
  }

  /* Filled inputs */
  .input--filled {
    border: none;
    background-color: var(--sl-input-filled-background-color);
    color: var(--sl-input-color);
  }

  .input--filled:hover:not(.input--disabled) {
    background-color: var(--sl-input-filled-background-color-hover);
  }

  .input--filled.input--focused:not(.input--disabled) {
    background-color: var(--sl-input-filled-background-color-focus);
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .input--filled.input--disabled {
    background-color: var(--sl-input-filled-background-color-disabled);
    opacity: 0.5;
    cursor: not-allowed;
  }

  .input__control {
    flex: 1 1 auto;
    font-family: inherit;
    font-size: inherit;
    font-weight: inherit;
    min-width: 0;
    height: 100%;
    color: var(--sl-input-color);
    border: none;
    background: inherit;
    box-shadow: none;
    padding: 0;
    margin: 0;
    cursor: inherit;
    -webkit-appearance: none;
  }

  .input__control::-webkit-search-decoration,
  .input__control::-webkit-search-cancel-button,
  .input__control::-webkit-search-results-button,
  .input__control::-webkit-search-results-decoration {
    -webkit-appearance: none;
  }

  .input__control:-webkit-autofill,
  .input__control:-webkit-autofill:hover,
  .input__control:-webkit-autofill:focus,
  .input__control:-webkit-autofill:active {
    box-shadow: 0 0 0 var(--sl-input-height-large) var(--sl-input-background-color-hover) inset !important;
    -webkit-text-fill-color: var(--sl-color-primary-500);
    caret-color: var(--sl-input-color);
  }

  .input--filled .input__control:-webkit-autofill,
  .input--filled .input__control:-webkit-autofill:hover,
  .input--filled .input__control:-webkit-autofill:focus,
  .input--filled .input__control:-webkit-autofill:active {
    box-shadow: 0 0 0 var(--sl-input-height-large) var(--sl-input-filled-background-color) inset !important;
  }

  .input__control::placeholder {
    color: var(--sl-input-placeholder-color);
    user-select: none;
    -webkit-user-select: none;
  }

  .input:hover:not(.input--disabled) .input__control {
    color: var(--sl-input-color-hover);
  }

  .input__control:focus {
    outline: none;
  }

  .input__prefix,
  .input__suffix {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    cursor: default;
  }

  .input__prefix ::slotted(sl-icon),
  .input__suffix ::slotted(sl-icon) {
    color: var(--sl-input-icon-color);
  }

  /*
   * Size modifiers
   */

  .input--small {
    border-radius: var(--sl-input-border-radius-small);
    font-size: var(--sl-input-font-size-small);
    height: var(--sl-input-height-small);
  }

  .input--small .input__control {
    height: calc(var(--sl-input-height-small) - var(--sl-input-border-width) * 2);
    padding: 0 var(--sl-input-spacing-small);
  }

  .input--small .input__clear,
  .input--small .input__password-toggle {
    width: calc(1em + var(--sl-input-spacing-small) * 2);
  }

  .input--small .input__prefix ::slotted(*) {
    margin-inline-start: var(--sl-input-spacing-small);
  }

  .input--small .input__suffix ::slotted(*) {
    margin-inline-end: var(--sl-input-spacing-small);
  }

  .input--medium {
    border-radius: var(--sl-input-border-radius-medium);
    font-size: var(--sl-input-font-size-medium);
    height: var(--sl-input-height-medium);
  }

  .input--medium .input__control {
    height: calc(var(--sl-input-height-medium) - var(--sl-input-border-width) * 2);
    padding: 0 var(--sl-input-spacing-medium);
  }

  .input--medium .input__clear,
  .input--medium .input__password-toggle {
    width: calc(1em + var(--sl-input-spacing-medium) * 2);
  }

  .input--medium .input__prefix ::slotted(*) {
    margin-inline-start: var(--sl-input-spacing-medium);
  }

  .input--medium .input__suffix ::slotted(*) {
    margin-inline-end: var(--sl-input-spacing-medium);
  }

  .input--large {
    border-radius: var(--sl-input-border-radius-large);
    font-size: var(--sl-input-font-size-large);
    height: var(--sl-input-height-large);
  }

  .input--large .input__control {
    height: calc(var(--sl-input-height-large) - var(--sl-input-border-width) * 2);
    padding: 0 var(--sl-input-spacing-large);
  }

  .input--large .input__clear,
  .input--large .input__password-toggle {
    width: calc(1em + var(--sl-input-spacing-large) * 2);
  }

  .input--large .input__prefix ::slotted(*) {
    margin-inline-start: var(--sl-input-spacing-large);
  }

  .input--large .input__suffix ::slotted(*) {
    margin-inline-end: var(--sl-input-spacing-large);
  }

  /*
   * Pill modifier
   */

  .input--pill.input--small {
    border-radius: var(--sl-input-height-small);
  }

  .input--pill.input--medium {
    border-radius: var(--sl-input-height-medium);
  }

  .input--pill.input--large {
    border-radius: var(--sl-input-height-large);
  }

  /*
   * Clearable + Password Toggle
   */

  .input__clear,
  .input__password-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: inherit;
    color: var(--sl-input-icon-color);
    border: none;
    background: none;
    padding: 0;
    transition: var(--sl-transition-fast) color;
    cursor: pointer;
  }

  .input__clear:hover,
  .input__password-toggle:hover {
    color: var(--sl-input-icon-color-hover);
  }

  .input__clear:focus,
  .input__password-toggle:focus {
    outline: none;
  }

  /* Don't show the browser's password toggle in Edge */
  ::-ms-reveal {
    display: none;
  }

  /* Hide the built-in number spinner */
  .input--no-spin-buttons input[type='number']::-webkit-outer-spin-button,
  .input--no-spin-buttons input[type='number']::-webkit-inner-spin-button {
    -webkit-appearance: none;
    display: none;
  }

  .input--no-spin-buttons input[type='number'] {
    -moz-appearance: textfield;
  }
`;var Pe=(t="value")=>(e,o)=>{let r=e.constructor,i=r.prototype.attributeChangedCallback;r.prototype.attributeChangedCallback=function(s,n,a){var l;let u=r.getPropertyOptions(t),p=typeof u.attribute=="string"?u.attribute:t;if(s===p){let d=u.converter||bt,f=(typeof d=="function"?d:(l=d?.fromAttribute)!=null?l:bt.fromAttribute)(a,u.type);this[t]!==f&&(this[o]=f)}i.call(this,s,n,a)}};var Er=M`
  .form-control .form-control__label {
    display: none;
  }

  .form-control .form-control__help-text {
    display: none;
  }

  /* Label */
  .form-control--has-label .form-control__label {
    display: inline-block;
    color: var(--sl-input-label-color);
    margin-bottom: var(--sl-spacing-3x-small);
  }

  .form-control--has-label.form-control--small .form-control__label {
    font-size: var(--sl-input-label-font-size-small);
  }

  .form-control--has-label.form-control--medium .form-control__label {
    font-size: var(--sl-input-label-font-size-medium);
  }

  .form-control--has-label.form-control--large .form-control__label {
    font-size: var(--sl-input-label-font-size-large);
  }

  :host([required]) .form-control--has-label .form-control__label::after {
    content: var(--sl-input-required-content);
    margin-inline-start: var(--sl-input-required-content-offset);
    color: var(--sl-input-required-content-color);
  }

  /* Help text */
  .form-control--has-help-text .form-control__help-text {
    display: block;
    color: var(--sl-input-help-text-color);
    margin-top: var(--sl-spacing-3x-small);
  }

  .form-control--has-help-text.form-control--small .form-control__help-text {
    font-size: var(--sl-input-help-text-font-size-small);
  }

  .form-control--has-help-text.form-control--medium .form-control__help-text {
    font-size: var(--sl-input-help-text-font-size-medium);
  }

  .form-control--has-help-text.form-control--large .form-control__help-text {
    font-size: var(--sl-input-help-text-font-size-large);
  }

  .form-control--has-help-text.form-control--radio-group .form-control__help-text {
    margin-top: var(--sl-spacing-2x-small);
  }
`;var ee=new WeakMap,oe=new WeakMap,re=new WeakMap,uo=new WeakSet,Le=new WeakMap,Ht=class{constructor(t,e){this.handleFormData=o=>{let r=this.options.disabled(this.host),i=this.options.name(this.host),s=this.options.value(this.host),n=this.host.tagName.toLowerCase()==="sl-button";this.host.isConnected&&!r&&!n&&typeof i=="string"&&i.length>0&&typeof s<"u"&&(Array.isArray(s)?s.forEach(a=>{o.formData.append(i,a.toString())}):o.formData.append(i,s.toString()))},this.handleFormSubmit=o=>{var r;let i=this.options.disabled(this.host),s=this.options.reportValidity;this.form&&!this.form.noValidate&&((r=ee.get(this.form))==null||r.forEach(n=>{this.setUserInteracted(n,!0)})),this.form&&!this.form.noValidate&&!i&&!s(this.host)&&(o.preventDefault(),o.stopImmediatePropagation())},this.handleFormReset=()=>{this.options.setValue(this.host,this.options.defaultValue(this.host)),this.setUserInteracted(this.host,!1),Le.set(this.host,[])},this.handleInteraction=o=>{let r=Le.get(this.host);r.includes(o.type)||r.push(o.type),r.length===this.options.assumeInteractionOn.length&&this.setUserInteracted(this.host,!0)},this.checkFormValidity=()=>{if(this.form&&!this.form.noValidate){let o=this.form.querySelectorAll("*");for(let r of o)if(typeof r.checkValidity=="function"&&!r.checkValidity())return!1}return!0},this.reportFormValidity=()=>{if(this.form&&!this.form.noValidate){let o=this.form.querySelectorAll("*");for(let r of o)if(typeof r.reportValidity=="function"&&!r.reportValidity())return!1}return!0},(this.host=t).addController(this),this.options=G({form:o=>{let r=o.form;if(r){let s=o.getRootNode().querySelector(`#${r}`);if(s)return s}return o.closest("form")},name:o=>o.name,value:o=>o.value,defaultValue:o=>o.defaultValue,disabled:o=>{var r;return(r=o.disabled)!=null?r:!1},reportValidity:o=>typeof o.reportValidity=="function"?o.reportValidity():!0,checkValidity:o=>typeof o.checkValidity=="function"?o.checkValidity():!0,setValue:(o,r)=>o.value=r,assumeInteractionOn:["sl-input"]},e)}hostConnected(){let t=this.options.form(this.host);t&&this.attachForm(t),Le.set(this.host,[]),this.options.assumeInteractionOn.forEach(e=>{this.host.addEventListener(e,this.handleInteraction)})}hostDisconnected(){this.detachForm(),Le.delete(this.host),this.options.assumeInteractionOn.forEach(t=>{this.host.removeEventListener(t,this.handleInteraction)})}hostUpdated(){let t=this.options.form(this.host);t||this.detachForm(),t&&this.form!==t&&(this.detachForm(),this.attachForm(t)),this.host.hasUpdated&&this.setValidity(this.host.validity.valid)}attachForm(t){t?(this.form=t,ee.has(this.form)?ee.get(this.form).add(this.host):ee.set(this.form,new Set([this.host])),this.form.addEventListener("formdata",this.handleFormData),this.form.addEventListener("submit",this.handleFormSubmit),this.form.addEventListener("reset",this.handleFormReset),oe.has(this.form)||(oe.set(this.form,this.form.reportValidity),this.form.reportValidity=()=>this.reportFormValidity()),re.has(this.form)||(re.set(this.form,this.form.checkValidity),this.form.checkValidity=()=>this.checkFormValidity())):this.form=void 0}detachForm(){if(!this.form)return;let t=ee.get(this.form);t&&(t.delete(this.host),t.size<=0&&(this.form.removeEventListener("formdata",this.handleFormData),this.form.removeEventListener("submit",this.handleFormSubmit),this.form.removeEventListener("reset",this.handleFormReset),oe.has(this.form)&&(this.form.reportValidity=oe.get(this.form),oe.delete(this.form)),re.has(this.form)&&(this.form.checkValidity=re.get(this.form),re.delete(this.form)),this.form=void 0))}setUserInteracted(t,e){e?uo.add(t):uo.delete(t),t.requestUpdate()}doAction(t,e){if(this.form){let o=document.createElement("button");o.type=t,o.style.position="absolute",o.style.width="0",o.style.height="0",o.style.clipPath="inset(50%)",o.style.overflow="hidden",o.style.whiteSpace="nowrap",e&&(o.name=e.name,o.value=e.value,["formaction","formenctype","formmethod","formnovalidate","formtarget"].forEach(r=>{e.hasAttribute(r)&&o.setAttribute(r,e.getAttribute(r))})),this.form.append(o),o.click(),o.remove()}}getForm(){var t;return(t=this.form)!=null?t:null}reset(t){this.doAction("reset",t)}submit(t){this.doAction("submit",t)}setValidity(t){let e=this.host,o=!!uo.has(e),r=!!e.required;e.toggleAttribute("data-required",r),e.toggleAttribute("data-optional",!r),e.toggleAttribute("data-invalid",!t),e.toggleAttribute("data-valid",t),e.toggleAttribute("data-user-invalid",!t&&o),e.toggleAttribute("data-user-valid",t&&o)}updateValidity(){let t=this.host;this.setValidity(t.validity.valid)}emitInvalidEvent(t){let e=new CustomEvent("sl-invalid",{bubbles:!1,composed:!1,cancelable:!0,detail:{}});t||e.preventDefault(),this.host.dispatchEvent(e)||t?.preventDefault()}},ze=Object.freeze({badInput:!1,customError:!1,patternMismatch:!1,rangeOverflow:!1,rangeUnderflow:!1,stepMismatch:!1,tooLong:!1,tooShort:!1,typeMismatch:!1,valid:!0,valueMissing:!1}),La=Object.freeze(yt(G({},ze),{valid:!1,valueMissing:!0})),za=Object.freeze(yt(G({},ze),{valid:!1,customError:!0}));var Ne=class{constructor(t,...e){this.slotNames=[],this.handleSlotChange=o=>{let r=o.target;(this.slotNames.includes("[default]")&&!r.name||r.name&&this.slotNames.includes(r.name))&&this.host.requestUpdate()},(this.host=t).addController(this),this.slotNames=e}hasDefaultSlot(){return[...this.host.childNodes].some(t=>{if(t.nodeType===t.TEXT_NODE&&t.textContent.trim()!=="")return!0;if(t.nodeType===t.ELEMENT_NODE){let e=t;if(e.tagName.toLowerCase()==="sl-visually-hidden")return!1;if(!e.hasAttribute("slot"))return!0}return!1})}hasNamedSlot(t){return this.host.querySelector(`:scope > [slot="${t}"]`)!==null}test(t){return t==="[default]"?this.hasDefaultSlot():this.hasNamedSlot(t)}hostConnected(){this.host.shadowRoot.addEventListener("slotchange",this.handleSlotChange)}hostDisconnected(){this.host.shadowRoot.removeEventListener("slotchange",this.handleSlotChange)}};var ho=new Set,It=new Map,dt,po="ltr",fo="en",Tr=typeof MutationObserver<"u"&&typeof document<"u"&&typeof document.documentElement<"u";if(Tr){let t=new MutationObserver(Rr);po=document.documentElement.dir||"ltr",fo=document.documentElement.lang||navigator.language,t.observe(document.documentElement,{attributes:!0,attributeFilter:["dir","lang"]})}function ie(...t){t.map(e=>{let o=e.$code.toLowerCase();It.has(o)?It.set(o,Object.assign(Object.assign({},It.get(o)),e)):It.set(o,e),dt||(dt=e)}),Rr()}function Rr(){Tr&&(po=document.documentElement.dir||"ltr",fo=document.documentElement.lang||navigator.language),[...ho.keys()].map(t=>{typeof t.requestUpdate=="function"&&t.requestUpdate()})}var Ve=class{constructor(e){this.host=e,this.host.addController(this)}hostConnected(){ho.add(this.host)}hostDisconnected(){ho.delete(this.host)}dir(){return`${this.host.dir||po}`.toLowerCase()}lang(){let e=`${this.host.lang||fo}`.toLowerCase().replace(/_/g,"-");try{return new Intl.Locale(e),e}catch{return dt?dt.$code.toLowerCase():"en"}}getTranslationData(e){var o,r;let i;try{i=new Intl.Locale(e.replace(/_/g,"-"))}catch{return{locale:void 0,language:"",region:"",primary:void 0,secondary:void 0}}let s=i.language.toLowerCase(),n=(r=(o=i.region)===null||o===void 0?void 0:o.toLowerCase())!==null&&r!==void 0?r:"",a=It.get(`${s}-${n}`),l=It.get(s);return{locale:i,language:s,region:n,primary:a,secondary:l}}exists(e,o){var r;let{primary:i,secondary:s}=this.getTranslationData((r=o.lang)!==null&&r!==void 0?r:this.lang());return o=Object.assign({includeFallback:!1},o),!!(i&&i[e]||s&&s[e]||o.includeFallback&&dt&&dt[e])}term(e,...o){let{primary:r,secondary:i}=this.getTranslationData(this.lang()),s;if(r&&r[e])s=r[e];else if(i&&i[e])s=i[e];else if(dt&&dt[e])s=dt[e];else return console.error(`No translation found for: ${String(e)}`),String(e);return typeof s=="function"?s(...o):s}date(e,o){return e=new Date(e),new Intl.DateTimeFormat(this.lang(),o).format(e)}number(e,o){return e=Number(e),isNaN(e)?"":new Intl.NumberFormat(this.lang(),o).format(e)}relativeTime(e,o,r){return new Intl.RelativeTimeFormat(this.lang(),r).format(e,o)}};var Mr={$code:"en",$name:"English",$dir:"ltr",carousel:"Carousel",clearEntry:"Clear entry",close:"Close",copied:"Copied",copy:"Copy",currentValue:"Current value",error:"Error",goToSlide:(t,e)=>`Go to slide ${t} of ${e}`,hidePassword:"Hide password",loading:"Loading",nextSlide:"Next slide",numOptionsSelected:t=>t===0?"No options selected":t===1?"1 option selected":`${t} options selected`,previousSlide:"Previous slide",progress:"Progress",remove:"Remove",resize:"Resize",scrollToEnd:"Scroll to end",scrollToStart:"Scroll to start",selectAColorFromTheScreen:"Select a color from the screen",showPassword:"Show password",slideNum:t=>`Slide ${t}`,toggleColorFormat:"Toggle color format"};ie(Mr);var Or=Mr;var J=class extends Ve{};ie(Or);var mo="";function Pr(t){mo=t}function Lr(t=""){if(!mo){let e=[...document.getElementsByTagName("script")],o=e.find(r=>r.hasAttribute("data-shoelace"));if(o)Pr(o.getAttribute("data-shoelace"));else{let r=e.find(s=>/shoelace(\.min)?\.js($|\?)/.test(s.src)||/shoelace-autoloader(\.min)?\.js($|\?)/.test(s.src)),i="";r&&(i=r.getAttribute("src")),Pr(i.split("/").slice(0,-1).join("/"))}}return mo.replace(/\/$/,"")+(t?`/${t.replace(/^\//,"")}`:"")}var xs={name:"default",resolver:t=>Lr(`assets/icons/${t}.svg`)},zr=xs;var Nr={caret:`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
  `,check:`
    <svg part="checked-icon" class="checkbox__icon" viewBox="0 0 16 16">
      <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd" stroke-linecap="round">
        <g stroke="currentColor">
          <g transform="translate(3.428571, 3.428571)">
            <path d="M0,5.71428571 L3.42857143,9.14285714"></path>
            <path d="M9.14285714,0 L3.42857143,9.14285714"></path>
          </g>
        </g>
      </g>
    </svg>
  `,"chevron-down":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-chevron-down" viewBox="0 0 16 16">
      <path fill-rule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z"/>
    </svg>
  `,"chevron-left":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-chevron-left" viewBox="0 0 16 16">
      <path fill-rule="evenodd" d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z"/>
    </svg>
  `,"chevron-right":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-chevron-right" viewBox="0 0 16 16">
      <path fill-rule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z"/>
    </svg>
  `,copy:`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-copy" viewBox="0 0 16 16">
      <path fill-rule="evenodd" d="M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V2Zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1H6ZM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1H2Z"/>
    </svg>
  `,eye:`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-eye" viewBox="0 0 16 16">
      <path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.058.087-.122.183-.195.288-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.134 13.134 0 0 1 1.172 8z"/>
      <path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0z"/>
    </svg>
  `,"eye-slash":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-eye-slash" viewBox="0 0 16 16">
      <path d="M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7.028 7.028 0 0 0-2.79.588l.77.771A5.944 5.944 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.134 13.134 0 0 1 14.828 8c-.058.087-.122.183-.195.288-.335.48-.83 1.12-1.465 1.755-.165.165-.337.328-.517.486l.708.709z"/>
      <path d="M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829l.822.822zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829z"/>
      <path d="M3.35 5.47c-.18.16-.353.322-.518.487A13.134 13.134 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7.029 7.029 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12-.708.708z"/>
    </svg>
  `,eyedropper:`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-eyedropper" viewBox="0 0 16 16">
      <path d="M13.354.646a1.207 1.207 0 0 0-1.708 0L8.5 3.793l-.646-.647a.5.5 0 1 0-.708.708L8.293 5l-7.147 7.146A.5.5 0 0 0 1 12.5v1.793l-.854.853a.5.5 0 1 0 .708.707L1.707 15H3.5a.5.5 0 0 0 .354-.146L11 7.707l1.146 1.147a.5.5 0 0 0 .708-.708l-.647-.646 3.147-3.146a1.207 1.207 0 0 0 0-1.708l-2-2zM2 12.707l7-7L10.293 7l-7 7H2v-1.293z"></path>
    </svg>
  `,"grip-vertical":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-grip-vertical" viewBox="0 0 16 16">
      <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"></path>
    </svg>
  `,indeterminate:`
    <svg part="indeterminate-icon" class="checkbox__icon" viewBox="0 0 16 16">
      <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd" stroke-linecap="round">
        <g stroke="currentColor" stroke-width="2">
          <g transform="translate(2.285714, 6.857143)">
            <path d="M10.2857143,1.14285714 L1.14285714,1.14285714"></path>
          </g>
        </g>
      </g>
    </svg>
  `,"person-fill":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-person-fill" viewBox="0 0 16 16">
      <path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1H3zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>
    </svg>
  `,"play-fill":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-play-fill" viewBox="0 0 16 16">
      <path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"></path>
    </svg>
  `,"pause-fill":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-pause-fill" viewBox="0 0 16 16">
      <path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"></path>
    </svg>
  `,radio:`
    <svg part="checked-icon" class="radio__icon" viewBox="0 0 16 16">
      <g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd">
        <g fill="currentColor">
          <circle cx="8" cy="8" r="3.42857143"></circle>
        </g>
      </g>
    </svg>
  `,"star-fill":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-star-fill" viewBox="0 0 16 16">
      <path d="M3.612 15.443c-.386.198-.824-.149-.746-.592l.83-4.73L.173 6.765c-.329-.314-.158-.888.283-.95l4.898-.696L7.538.792c.197-.39.73-.39.927 0l2.184 4.327 4.898.696c.441.062.612.636.282.95l-3.522 3.356.83 4.73c.078.443-.36.79-.746.592L8 13.187l-4.389 2.256z"/>
    </svg>
  `,"x-lg":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-x-lg" viewBox="0 0 16 16">
      <path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8 2.146 2.854Z"/>
    </svg>
  `,"x-circle-fill":`
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-x-circle-fill" viewBox="0 0 16 16">
      <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293 5.354 4.646z"></path>
    </svg>
  `},$s={name:"system",resolver:t=>t in Nr?`data:image/svg+xml,${encodeURIComponent(Nr[t])}`:""},Vr=$s;var ks=[zr,Vr],go=[];function Dr(t){go.push(t)}function Br(t){go=go.filter(e=>e!==t)}function bo(t){return ks.find(e=>e.name===t)}var Hr=M`
  :host {
    display: inline-block;
    width: 1em;
    height: 1em;
    box-sizing: content-box !important;
  }

  svg {
    display: block;
    height: 100%;
    width: 100%;
  }
`;function j(t,e){let o=G({waitUntilFirstUpdate:!1},e);return(r,i)=>{let{update:s}=r,n=Array.isArray(t)?t:[t];r.update=function(a){n.forEach(l=>{let u=l;if(a.has(u)){let p=a.get(u),d=this[u];p!==d&&(!o.waitUntilFirstUpdate||this.hasUpdated)&&this[i](p,d)}}),s.call(this,a)}}}var{I:nl}=mr;var Ir=(t,e)=>e===void 0?t?._$litType$!==void 0:t?._$litType$===e;var Fr=t=>t.strings===void 0;var Cs={},Ur=(t,e=Cs)=>t._$AH=e;var se=Symbol(),De=Symbol(),vo,yo=new Map,W=class extends L{constructor(){super(...arguments),this.initialRender=!1,this.svg=null,this.label="",this.library="default"}async resolveIcon(t,e){var o;let r;if(e?.spriteSheet)return this.svg=C`<svg part="svg">
        <use part="use" href="${t}"></use>
      </svg>`,this.svg;try{if(r=await fetch(t,{mode:"cors"}),!r.ok)return r.status===410?se:De}catch{return De}try{let i=document.createElement("div");i.innerHTML=await r.text();let s=i.firstElementChild;if(((o=s?.tagName)==null?void 0:o.toLowerCase())!=="svg")return se;vo||(vo=new DOMParser);let a=vo.parseFromString(s.outerHTML,"text/html").body.querySelector("svg");return a?(a.part.add("svg"),document.adoptNode(a)):se}catch{return se}}connectedCallback(){super.connectedCallback(),Dr(this)}firstUpdated(){this.initialRender=!0,this.setIcon()}disconnectedCallback(){super.disconnectedCallback(),Br(this)}getIconSource(){let t=bo(this.library);return this.name&&t?{url:t.resolver(this.name),fromLibrary:!0}:{url:this.src,fromLibrary:!1}}handleLabelChange(){typeof this.label=="string"&&this.label.length>0?(this.setAttribute("role","img"),this.setAttribute("aria-label",this.label),this.removeAttribute("aria-hidden")):(this.removeAttribute("role"),this.removeAttribute("aria-label"),this.setAttribute("aria-hidden","true"))}async setIcon(){var t;let{url:e,fromLibrary:o}=this.getIconSource(),r=o?bo(this.library):void 0;if(!e){this.svg=null;return}let i=yo.get(e);if(i||(i=this.resolveIcon(e,r),yo.set(e,i)),!this.initialRender)return;let s=await i;if(s===De&&yo.delete(e),e===this.getIconSource().url){if(Ir(s)){if(this.svg=s,r){await this.updateComplete;let n=this.shadowRoot.querySelector("[part='svg']");typeof r.mutator=="function"&&n&&r.mutator(n)}return}switch(s){case De:case se:this.svg=null,this.emit("sl-error");break;default:this.svg=s.cloneNode(!0),(t=r?.mutator)==null||t.call(r,this.svg),this.emit("sl-load")}}}render(){return this.svg}};W.styles=[D,Hr];c([B()],W.prototype,"svg",2);c([h({reflect:!0})],W.prototype,"name",2);c([h()],W.prototype,"src",2);c([h()],W.prototype,"label",2);c([h({reflect:!0})],W.prototype,"library",2);c([j("label")],W.prototype,"handleLabelChange",1);c([j(["name","src","library"])],W.prototype,"setIcon",1);var rt={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},Ft=t=>(...e)=>({_$litDirective$:t,values:e}),wt=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,o,r){this._$Ct=e,this._$AM=o,this._$Ci=r}_$AS(e,o){return this.update(e,o)}update(e,o){return this.render(...o)}};var K=Ft(class extends wt{constructor(t){if(super(t),t.type!==rt.ATTRIBUTE||t.name!=="class"||t.strings?.length>2)throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.")}render(t){return" "+Object.keys(t).filter(e=>t[e]).join(" ")+" "}update(t,[e]){if(this.st===void 0){this.st=new Set,t.strings!==void 0&&(this.nt=new Set(t.strings.join(" ").split(/\s/).filter(r=>r!=="")));for(let r in e)e[r]&&!this.nt?.has(r)&&this.st.add(r);return this.render(e)}let o=t.element.classList;for(let r of this.st)r in e||(o.remove(r),this.st.delete(r));for(let r in e){let i=!!e[r];i===this.st.has(r)||this.nt?.has(r)||(i?(o.add(r),this.st.add(r)):(o.remove(r),this.st.delete(r)))}return F}});var k=t=>t??P;var jr=Ft(class extends wt{constructor(t){if(super(t),t.type!==rt.PROPERTY&&t.type!==rt.ATTRIBUTE&&t.type!==rt.BOOLEAN_ATTRIBUTE)throw Error("The `live` directive is not allowed on child or event bindings");if(!Fr(t))throw Error("`live` bindings can only contain a single expression")}render(t){return t}update(t,[e]){if(e===F||e===P)return e;let o=t.element,r=t.name;if(t.type===rt.PROPERTY){if(e===o[r])return F}else if(t.type===rt.BOOLEAN_ATTRIBUTE){if(!!e===o.hasAttribute(r))return F}else if(t.type===rt.ATTRIBUTE&&o.getAttribute(r)===e+"")return F;return Ur(t),e}});var b=class extends L{constructor(){super(...arguments),this.formControlController=new Ht(this,{assumeInteractionOn:["sl-blur","sl-input"]}),this.hasSlotController=new Ne(this,"help-text","label"),this.localize=new J(this),this.hasFocus=!1,this.title="",this.__numberInput=Object.assign(document.createElement("input"),{type:"number"}),this.__dateInput=Object.assign(document.createElement("input"),{type:"date"}),this.type="text",this.name="",this.value="",this.defaultValue="",this.size="medium",this.filled=!1,this.pill=!1,this.label="",this.helpText="",this.clearable=!1,this.disabled=!1,this.placeholder="",this.readonly=!1,this.passwordToggle=!1,this.passwordVisible=!1,this.noSpinButtons=!1,this.form="",this.required=!1,this.spellcheck=!0}get valueAsDate(){var t;return this.__dateInput.type=this.type,this.__dateInput.value=this.value,((t=this.input)==null?void 0:t.valueAsDate)||this.__dateInput.valueAsDate}set valueAsDate(t){this.__dateInput.type=this.type,this.__dateInput.valueAsDate=t,this.value=this.__dateInput.value}get valueAsNumber(){var t;return this.__numberInput.value=this.value,((t=this.input)==null?void 0:t.valueAsNumber)||this.__numberInput.valueAsNumber}set valueAsNumber(t){this.__numberInput.valueAsNumber=t,this.value=this.__numberInput.value}get validity(){return this.input.validity}get validationMessage(){return this.input.validationMessage}firstUpdated(){this.formControlController.updateValidity()}handleBlur(){this.hasFocus=!1,this.emit("sl-blur")}handleChange(){this.value=this.input.value,this.emit("sl-change")}handleClearClick(t){t.preventDefault(),this.value!==""&&(this.value="",this.emit("sl-clear"),this.emit("sl-input"),this.emit("sl-change")),this.input.focus()}handleFocus(){this.hasFocus=!0,this.emit("sl-focus")}handleInput(){this.value=this.input.value,this.formControlController.updateValidity(),this.emit("sl-input")}handleInvalid(t){this.formControlController.setValidity(!1),this.formControlController.emitInvalidEvent(t)}handleKeyDown(t){let e=t.metaKey||t.ctrlKey||t.shiftKey||t.altKey;t.key==="Enter"&&!e&&setTimeout(()=>{!t.defaultPrevented&&!t.isComposing&&this.formControlController.submit()})}handlePasswordToggle(){this.passwordVisible=!this.passwordVisible}handleDisabledChange(){this.formControlController.setValidity(this.disabled)}handleStepChange(){this.input.step=String(this.step),this.formControlController.updateValidity()}async handleValueChange(){await this.updateComplete,this.formControlController.updateValidity()}focus(t){this.input.focus(t)}blur(){this.input.blur()}select(){this.input.select()}setSelectionRange(t,e,o="none"){this.input.setSelectionRange(t,e,o)}setRangeText(t,e,o,r="preserve"){let i=e??this.input.selectionStart,s=o??this.input.selectionEnd;this.input.setRangeText(t,i,s,r),this.value!==this.input.value&&(this.value=this.input.value)}showPicker(){"showPicker"in HTMLInputElement.prototype&&this.input.showPicker()}stepUp(){this.input.stepUp(),this.value!==this.input.value&&(this.value=this.input.value)}stepDown(){this.input.stepDown(),this.value!==this.input.value&&(this.value=this.input.value)}checkValidity(){return this.input.checkValidity()}getForm(){return this.formControlController.getForm()}reportValidity(){return this.input.reportValidity()}setCustomValidity(t){this.input.setCustomValidity(t),this.formControlController.updateValidity()}render(){let t=this.hasSlotController.test("label"),e=this.hasSlotController.test("help-text"),o=this.label?!0:!!t,r=this.helpText?!0:!!e,s=this.clearable&&!this.disabled&&!this.readonly&&(typeof this.value=="number"||this.value.length>0);return C`
      <div
        part="form-control"
        class=${K({"form-control":!0,"form-control--small":this.size==="small","form-control--medium":this.size==="medium","form-control--large":this.size==="large","form-control--has-label":o,"form-control--has-help-text":r})}
      >
        <label
          part="form-control-label"
          class="form-control__label"
          for="input"
          aria-hidden=${o?"false":"true"}
        >
          <slot name="label">${this.label}</slot>
        </label>

        <div part="form-control-input" class="form-control-input">
          <div
            part="base"
            class=${K({input:!0,"input--small":this.size==="small","input--medium":this.size==="medium","input--large":this.size==="large","input--pill":this.pill,"input--standard":!this.filled,"input--filled":this.filled,"input--disabled":this.disabled,"input--focused":this.hasFocus,"input--empty":!this.value,"input--no-spin-buttons":this.noSpinButtons})}
          >
            <span part="prefix" class="input__prefix">
              <slot name="prefix"></slot>
            </span>

            <input
              part="input"
              id="input"
              class="input__control"
              type=${this.type==="password"&&this.passwordVisible?"text":this.type}
              title=${this.title}
              name=${k(this.name)}
              ?disabled=${this.disabled}
              ?readonly=${this.readonly}
              ?required=${this.required}
              placeholder=${k(this.placeholder)}
              minlength=${k(this.minlength)}
              maxlength=${k(this.maxlength)}
              min=${k(this.min)}
              max=${k(this.max)}
              step=${k(this.step)}
              .value=${jr(this.value)}
              autocapitalize=${k(this.autocapitalize)}
              autocomplete=${k(this.autocomplete)}
              autocorrect=${k(this.autocorrect)}
              ?autofocus=${this.autofocus}
              spellcheck=${this.spellcheck}
              pattern=${k(this.pattern)}
              enterkeyhint=${k(this.enterkeyhint)}
              inputmode=${k(this.inputmode)}
              aria-describedby="help-text"
              @change=${this.handleChange}
              @input=${this.handleInput}
              @invalid=${this.handleInvalid}
              @keydown=${this.handleKeyDown}
              @focus=${this.handleFocus}
              @blur=${this.handleBlur}
            />

            ${s?C`
                  <button
                    part="clear-button"
                    class="input__clear"
                    type="button"
                    aria-label=${this.localize.term("clearEntry")}
                    @click=${this.handleClearClick}
                    tabindex="-1"
                  >
                    <slot name="clear-icon">
                      <sl-icon name="x-circle-fill" library="system"></sl-icon>
                    </slot>
                  </button>
                `:""}
            ${this.passwordToggle&&!this.disabled?C`
                  <button
                    part="password-toggle-button"
                    class="input__password-toggle"
                    type="button"
                    aria-label=${this.localize.term(this.passwordVisible?"hidePassword":"showPassword")}
                    @click=${this.handlePasswordToggle}
                    tabindex="-1"
                  >
                    ${this.passwordVisible?C`
                          <slot name="show-password-icon">
                            <sl-icon name="eye-slash" library="system"></sl-icon>
                          </slot>
                        `:C`
                          <slot name="hide-password-icon">
                            <sl-icon name="eye" library="system"></sl-icon>
                          </slot>
                        `}
                  </button>
                `:""}

            <span part="suffix" class="input__suffix">
              <slot name="suffix"></slot>
            </span>
          </div>
        </div>

        <div
          part="form-control-help-text"
          id="help-text"
          class="form-control__help-text"
          aria-hidden=${r?"false":"true"}
        >
          <slot name="help-text">${this.helpText}</slot>
        </div>
      </div>
    `}};b.styles=[D,Er,Sr];b.dependencies={"sl-icon":W};c([N(".input__control")],b.prototype,"input",2);c([B()],b.prototype,"hasFocus",2);c([h()],b.prototype,"title",2);c([h({reflect:!0})],b.prototype,"type",2);c([h()],b.prototype,"name",2);c([h()],b.prototype,"value",2);c([Pe()],b.prototype,"defaultValue",2);c([h({reflect:!0})],b.prototype,"size",2);c([h({type:Boolean,reflect:!0})],b.prototype,"filled",2);c([h({type:Boolean,reflect:!0})],b.prototype,"pill",2);c([h()],b.prototype,"label",2);c([h({attribute:"help-text"})],b.prototype,"helpText",2);c([h({type:Boolean})],b.prototype,"clearable",2);c([h({type:Boolean,reflect:!0})],b.prototype,"disabled",2);c([h()],b.prototype,"placeholder",2);c([h({type:Boolean,reflect:!0})],b.prototype,"readonly",2);c([h({attribute:"password-toggle",type:Boolean})],b.prototype,"passwordToggle",2);c([h({attribute:"password-visible",type:Boolean})],b.prototype,"passwordVisible",2);c([h({attribute:"no-spin-buttons",type:Boolean})],b.prototype,"noSpinButtons",2);c([h({reflect:!0})],b.prototype,"form",2);c([h({type:Boolean,reflect:!0})],b.prototype,"required",2);c([h()],b.prototype,"pattern",2);c([h({type:Number})],b.prototype,"minlength",2);c([h({type:Number})],b.prototype,"maxlength",2);c([h()],b.prototype,"min",2);c([h()],b.prototype,"max",2);c([h()],b.prototype,"step",2);c([h()],b.prototype,"autocapitalize",2);c([h()],b.prototype,"autocorrect",2);c([h()],b.prototype,"autocomplete",2);c([h({type:Boolean})],b.prototype,"autofocus",2);c([h()],b.prototype,"enterkeyhint",2);c([h({type:Boolean,converter:{fromAttribute:t=>!(!t||t==="false"),toAttribute:t=>t?"true":"false"}})],b.prototype,"spellcheck",2);c([h()],b.prototype,"inputmode",2);c([j("disabled",{waitUntilFirstUpdate:!0})],b.prototype,"handleDisabledChange",1);c([j("step",{waitUntilFirstUpdate:!0})],b.prototype,"handleStepChange",1);c([j("value",{waitUntilFirstUpdate:!0})],b.prototype,"handleValueChange",1);function Be(t,e){function o(i){let s=t.getBoundingClientRect(),n=t.ownerDocument.defaultView,a=s.left+n.scrollX,l=s.top+n.scrollY,u=i.pageX-a,p=i.pageY-l;e?.onMove&&e.onMove(u,p)}function r(){document.removeEventListener("pointermove",o),document.removeEventListener("pointerup",r),e?.onStop&&e.onStop()}document.addEventListener("pointermove",o,{passive:!0}),document.addEventListener("pointerup",r),e?.initialEvent instanceof PointerEvent&&o(e.initialEvent)}var qr=M`
  :host {
    display: inline-block;
  }

  .dropdown::part(popup) {
    z-index: var(--sl-z-index-dropdown);
  }

  .dropdown[data-current-placement^='top']::part(popup) {
    transform-origin: bottom;
  }

  .dropdown[data-current-placement^='bottom']::part(popup) {
    transform-origin: top;
  }

  .dropdown[data-current-placement^='left']::part(popup) {
    transform-origin: right;
  }

  .dropdown[data-current-placement^='right']::part(popup) {
    transform-origin: left;
  }

  .dropdown__trigger {
    display: block;
  }

  .dropdown__panel {
    font-family: var(--sl-font-sans);
    font-size: var(--sl-font-size-medium);
    font-weight: var(--sl-font-weight-normal);
    box-shadow: var(--sl-shadow-large);
    border-radius: var(--sl-border-radius-medium);
    pointer-events: none;
  }

  .dropdown--open .dropdown__panel {
    display: block;
    pointer-events: all;
  }

  /* When users slot a menu, make sure it conforms to the popup's auto-size */
  ::slotted(sl-menu) {
    max-width: var(--auto-size-available-width) !important;
    max-height: var(--auto-size-available-height) !important;
  }
`;function*Kr(t=document.activeElement){t!=null&&(yield t,"shadowRoot"in t&&t.shadowRoot&&t.shadowRoot.mode!=="closed"&&(yield*Cr(Kr(t.shadowRoot.activeElement))))}function Gr(){return[...Kr()].pop()}var Wr=new WeakMap;function Yr(t){let e=Wr.get(t);return e||(e=window.getComputedStyle(t,null),Wr.set(t,e)),e}function As(t){if(typeof t.checkVisibility=="function")return t.checkVisibility({checkOpacity:!1,checkVisibilityCSS:!0});let e=Yr(t);return e.visibility!=="hidden"&&e.display!=="none"}function Ss(t){let e=Yr(t),{overflowY:o,overflowX:r}=e;return o==="scroll"||r==="scroll"?!0:o!=="auto"||r!=="auto"?!1:t.scrollHeight>t.clientHeight&&o==="auto"||t.scrollWidth>t.clientWidth&&r==="auto"}function Es(t){let e=t.tagName.toLowerCase(),o=Number(t.getAttribute("tabindex"));if(t.hasAttribute("tabindex")&&(isNaN(o)||o<=-1)||t.hasAttribute("disabled")||t.closest("[inert]"))return!1;if(e==="input"&&t.getAttribute("type")==="radio"){let s=t.getRootNode(),n=`input[type='radio'][name="${t.getAttribute("name")}"]`,a=s.querySelector(`${n}:checked`);return a?a===t:s.querySelector(n)===t}return As(t)?(e==="audio"||e==="video")&&t.hasAttribute("controls")||t.hasAttribute("tabindex")||t.hasAttribute("contenteditable")&&t.getAttribute("contenteditable")!=="false"||["button","input","select","textarea","a","audio","video","summary","iframe"].includes(e)?!0:Ss(t):!1}function Xr(t){var e,o;let r=Rs(t),i=(e=r[0])!=null?e:null,s=(o=r[r.length-1])!=null?o:null;return{start:i,end:s}}function Ts(t,e){var o;return((o=t.getRootNode({composed:!0}))==null?void 0:o.host)!==e}function Rs(t){let e=new WeakMap,o=[];function r(i){if(i instanceof Element){if(i.hasAttribute("inert")||i.closest("[inert]")||e.has(i))return;e.set(i,!0),!o.includes(i)&&Es(i)&&o.push(i),i instanceof HTMLSlotElement&&Ts(i,t)&&i.assignedElements({flatten:!0}).forEach(s=>{r(s)}),i.shadowRoot!==null&&i.shadowRoot.mode==="open"&&r(i.shadowRoot)}for(let s of i.children)r(s)}return r(t),o.sort((i,s)=>{let n=Number(i.getAttribute("tabindex"))||0;return(Number(s.getAttribute("tabindex"))||0)-n})}var Zr=M`
  :host {
    --arrow-color: var(--sl-color-neutral-1000);
    --arrow-size: 6px;

    /*
     * These properties are computed to account for the arrow's dimensions after being rotated 45º. The constant
     * 0.7071 is derived from sin(45), which is the diagonal size of the arrow's container after rotating.
     */
    --arrow-size-diagonal: calc(var(--arrow-size) * 0.7071);
    --arrow-padding-offset: calc(var(--arrow-size-diagonal) - var(--arrow-size));

    display: contents;
  }

  .popup {
    position: absolute;
    isolation: isolate;
    max-width: var(--auto-size-available-width, none);
    max-height: var(--auto-size-available-height, none);
  }

  .popup--fixed {
    position: fixed;
  }

  .popup:not(.popup--active) {
    display: none;
  }

  .popup__arrow {
    position: absolute;
    width: calc(var(--arrow-size-diagonal) * 2);
    height: calc(var(--arrow-size-diagonal) * 2);
    rotate: 45deg;
    background: var(--arrow-color);
    z-index: -1;
  }

  /* Hover bridge */
  .popup-hover-bridge:not(.popup-hover-bridge--visible) {
    display: none;
  }

  .popup-hover-bridge {
    position: fixed;
    z-index: calc(var(--sl-z-index-dropdown) - 1);
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    clip-path: polygon(
      var(--hover-bridge-top-left-x, 0) var(--hover-bridge-top-left-y, 0),
      var(--hover-bridge-top-right-x, 0) var(--hover-bridge-top-right-y, 0),
      var(--hover-bridge-bottom-right-x, 0) var(--hover-bridge-bottom-right-y, 0),
      var(--hover-bridge-bottom-left-x, 0) var(--hover-bridge-bottom-left-y, 0)
    );
  }
`;var pt=Math.min,nt=Math.max,ae=Math.round,le=Math.floor,ft=t=>({x:t,y:t}),Ms={left:"right",right:"left",bottom:"top",top:"bottom"};function ce(t,e,o){return nt(t,pt(e,o))}function Tt(t,e){return typeof t=="function"?t(e):t}function Rt(t){return t.split("-")[0]}function Mt(t){return t.split("-")[1]}function wo(t){return t==="x"?"y":"x"}function ue(t){return t==="y"?"height":"width"}function it(t){let e=t[0];return e==="t"||e==="b"?"y":"x"}function Ie(t){return wo(it(t))}function Jr(t,e,o){o===void 0&&(o=!1);let r=Mt(t),i=Ie(t),s=ue(i),n=i==="x"?r===(o?"end":"start")?"right":"left":r==="start"?"bottom":"top";return e.reference[s]>e.floating[s]&&(n=ne(n)),[n,ne(n)]}function Qr(t){let e=ne(t);return[He(t),e,He(e)]}function He(t){return t.includes("start")?t.replace("start","end"):t.replace("end","start")}function Os(t,e,o){return it(t)==="y"?e!==!!o?["left","right"]:["right","left"]:e?["top","bottom"]:["bottom","top"]}function ti(t,e,o,r){let i=Mt(t),s=Os(t,o==="start",r);return i&&(s=s.map(n=>n+"-"+i),e&&(s=s.concat(s.map(He)))),s}function ne(t){let e=Rt(t);return Ms[e]+t.slice(e.length)}function Ps(t){var e,o,r,i;return{top:(e=t.top)!=null?e:0,right:(o=t.right)!=null?o:0,bottom:(r=t.bottom)!=null?r:0,left:(i=t.left)!=null?i:0}}function _o(t){return typeof t!="number"?Ps(t):{top:t,right:t,bottom:t,left:t}}function Ot(t){let{x:e,y:o,width:r,height:i}=t;return{width:r,height:i,top:o,left:e,right:e+r,bottom:o+i,x:e,y:o}}function ei(t,e,o){let{reference:r,floating:i}=t,s=it(e),n=Ie(e),a=ue(s),l=ue(n),u=Rt(e),p=Mt(e),d=r[l]/2-i[l]/2;return{[s]:u==="top"||u==="left"?r[s]-i[a]:r[s]+r[a],[n]:r[n]+r[l]/2-i[l]/2+(p?d*(p==="end"?1:-1)*(o&&s==="y"?-1:1):0)}}async function oi(t,e){var o;e===void 0&&(e={});let{x:r,y:i,platform:s,rects:n,elements:a,strategy:l}=t,{boundary:u="clippingAncestors",rootBoundary:p="viewport",elementContext:d="floating",altBoundary:m=!1,padding:f=0}=Tt(e,t),g=_o(f),w=a[m?d==="floating"?"reference":"floating":d],S=Ot(await s.getClippingRect({element:(o=await(s.isElement==null?void 0:s.isElement(w)))==null||o?w:w.contextElement||await(s.getDocumentElement==null?void 0:s.getDocumentElement(a.floating)),boundary:u,rootBoundary:p,strategy:l})),_=d==="floating"?{x:r,y:i,width:n.floating.width,height:n.floating.height}:n.reference,T=await(s.getOffsetParent==null?void 0:s.getOffsetParent(a.floating)),x=Ot(s.convertOffsetParentRelativeRectToViewportRelativeRect?await s.convertOffsetParentRelativeRectToViewportRelativeRect({elements:a,rect:_,offsetParent:T,strategy:l}):_),R=_.width?x.width/_.width:0,$=_.height?x.height/_.height:0,O=await(s.isElement==null?void 0:s.isElement(T))&&await(s.getScale==null?void 0:s.getScale(T))||{x:R||$||1,y:$||R||1};return{top:(S.top-x.top+g.top)/O.y,bottom:(x.bottom-S.bottom+g.bottom)/O.y,left:(S.left-x.left+g.left)/O.x,right:(x.right-S.right+g.right)/O.x}}var Ls=50,ri=async(t,e,o)=>{let{placement:r="bottom",strategy:i="absolute",middleware:s=[],platform:n}=o,a=n.detectOverflow?n:{...n,detectOverflow:oi},l=await(n.isRTL==null?void 0:n.isRTL(e)),u=await n.getElementRects({reference:t,floating:e,strategy:i}),{x:p,y:d}=ei(u,r,l),m=r,f=0,g={};for(let y=0;y<s.length;y++){let w=s[y];if(!w)continue;let{name:S,fn:_}=w,{x:T,y:x,data:R,reset:$}=await _({x:p,y:d,initialPlacement:r,placement:m,strategy:i,middlewareData:g,rects:u,platform:a,elements:{reference:t,floating:e}});p=T??p,d=x??d,g[S]={...g[S],...R},$&&f<Ls&&(f++,typeof $=="object"&&($.placement&&(m=$.placement),$.rects&&(u=$.rects===!0?await n.getElementRects({reference:t,floating:e,strategy:i}):$.rects),{x:p,y:d}=ei(u,m,l)),y=-1)}return{x:p,y:d,placement:m,strategy:i,middlewareData:g}},ii=t=>({name:"arrow",options:t,async fn(e){let{placement:o,rects:r,platform:i,elements:s,middlewareData:n}=e,{element:a,padding:l=0}=Tt(t,e)||{};if(a==null)return{};let u=_o(l),p=Ie(o),d=ue(p),m=await i.getDimensions(a),f=p==="y",g=f?"top":"left",y=f?"bottom":"right",w=f?"clientHeight":"clientWidth",S=r.reference[d]+r.reference[p]-e[p]-r.floating[d],_=e[p]-r.reference[p],T=await(i.getOffsetParent==null?void 0:i.getOffsetParent(a)),x=T?T[w]:0;(!x||!await(i.isElement==null?void 0:i.isElement(T)))&&(x=s.floating[w]||r.floating[d]);let R=S/2-_/2,$=x/2-m[d]/2-1,O=pt(u[g],$),H=pt(u[y],$),Z=x-m[d]-H,z=x/2-m[d]/2+R,lt=ce(O,z,Z),ct=!n.arrow&&Mt(o)!=null&&z!==lt&&r.reference[d]/2-(z<O?O:H)-m[d]/2<0,Dt=ct?z<O?z-O:z-Z:0;return{[p]:e[p]+Dt,data:{[p]:lt,centerOffset:z-lt-Dt,...ct&&{alignmentOffset:Dt}},reset:ct}}});var si=function(t){return t===void 0&&(t={}),{name:"flip",options:t,async fn(e){var o,r;let{placement:i,middlewareData:s,rects:n,initialPlacement:a,platform:l,elements:u}=e,{mainAxis:p=!0,crossAxis:d=!0,fallbackPlacements:m,fallbackStrategy:f="bestFit",fallbackAxisSideDirection:g="none",flipAlignment:y=!0,...w}=Tt(t,e);if((o=s.arrow)!=null&&o.alignmentOffset)return{};let S=Rt(i),_=it(a),T=Rt(a)===a,x=await(l.isRTL==null?void 0:l.isRTL(u.floating)),R=m||(T||!y?[ne(a)]:Qr(a)),$=g!=="none";!m&&$&&R.push(...ti(a,y,g,x));let O=[a,...R],H=await l.detectOverflow(e,w),Z=[],z=((r=s.flip)==null?void 0:r.overflows)||[];if(p&&Z.push(H[S]),d){let xt=Jr(i,n,x);Z.push(H[xt[0]],H[xt[1]])}if(z=[...z,{placement:i,overflows:Z}],!Z.every(xt=>xt<=0)){var lt,ct;let xt=(((lt=s.flip)==null?void 0:lt.index)||0)+1,Ze=O[xt];if(Ze&&(!(d==="alignment"?_!==it(Ze):!1)||z.every(ot=>it(ot.placement)===_?ot.overflows[0]>0:!0)))return{data:{index:xt,overflows:z},reset:{placement:Ze}};let Gt=(ct=z.filter(et=>et.overflows[0]<=0).sort((et,ot)=>et.overflows[1]-ot.overflows[1])[0])==null?void 0:ct.placement;if(!Gt)if(f==="bestFit"){var Dt;Gt=(Dt=z.filter(et=>{let ot=it(et.placement);return!$||ot===_||ot==="y"}).map(et=>[et.placement,et.overflows.reduce((ot,Xo)=>ot+(Xo>0?Xo:0),0)]).sort((et,ot)=>et[1]-ot[1])[0])==null?void 0:Dt[0]}else f==="initialPlacement"&&(Gt=a);if(i!==Gt)return{reset:{placement:Gt}}}return{}}}};var zs=new Set(["left","top"]);async function Ns(t,e){let{placement:o,platform:r,elements:i}=t,s=await(r.isRTL==null?void 0:r.isRTL(i.floating)),n=Rt(o),a=Mt(o),l=it(o)==="y",u=zs.has(n)?-1:1,p=s&&l?-1:1,d=Tt(e,t),m,f=0,g;return typeof d=="number"?m=d:(m=d.mainAxis||0,f=d.crossAxis||0,g=d.alignmentAxis),a&&typeof g=="number"&&(f=a==="end"?g*-1:g),l?{x:f*p,y:m*u}:{x:m*u,y:f*p}}var ni=function(t){return t===void 0&&(t=0),{name:"offset",options:t,async fn(e){var o,r;let{x:i,y:s,placement:n,middlewareData:a}=e,l=await Ns(e,t);return n===((o=a.offset)==null?void 0:o.placement)&&(r=a.arrow)!=null&&r.alignmentOffset?{}:{x:i+l.x,y:s+l.y,data:{...l,placement:n}}}}},ai=function(t){return t===void 0&&(t={}),{name:"shift",options:t,async fn(e){let{x:o,y:r,placement:i,platform:s}=e,{mainAxis:n=!0,crossAxis:a=!1,limiter:l={fn:S=>{let{x:_,y:T}=S;return{x:_,y:T}}},...u}=Tt(t,e),p=await s.detectOverflow(e,u),d=it(i),m=wo(d),f=e[m],g=e[d],y=(S,_)=>ce(_+p[S==="y"?"top":"left"],_,_-p[S==="y"?"bottom":"right"]);n&&(f=y(m,f)),a&&(g=y(d,g));let w=l.fn({...e,[m]:f,[d]:g});return{...w,data:{x:w.x-o,y:w.y-r,enabled:{[m]:n,[d]:a}}}}}};var li=function(t){return t===void 0&&(t={}),{name:"size",options:t,async fn(e){let{placement:o,rects:r,platform:i,elements:s}=e,{apply:n=()=>{},...a}=Tt(t,e),l=await i.detectOverflow(e,a),u=Rt(o),p=Mt(o),d=it(o)==="y",{width:m,height:f}=r.floating,g,y;d?(g=u,y=p===(await(i.isRTL==null?void 0:i.isRTL(s.floating))?"start":"end")?"left":"right"):(y=u,g=p==="end"?"top":"bottom");let w=f-l.top-l.bottom,S=m-l.left-l.right,_=pt(f-l[g],w),T=pt(m-l[y],S),x=e.middlewareData.shift,R=!x,$=_,O=T;x!=null&&x.enabled.x&&(O=S),x!=null&&x.enabled.y&&($=w),R&&!p&&(d?O=m-2*nt(l.left,l.right):$=f-2*nt(l.top,l.bottom)),await n({...e,availableWidth:O,availableHeight:$});let H=await i.getDimensions(s.floating);return m!==H.width||f!==H.height?{reset:{rects:!0}}:{}}}};function Fe(){return typeof window<"u"}function Ut(t){return ui(t)?(t.nodeName||"").toLowerCase():"#document"}function q(t){var e;return(t==null||(e=t.ownerDocument)==null?void 0:e.defaultView)||window}function st(t){var e;return(e=(ui(t)?t.ownerDocument:t.document)||window.document)==null?void 0:e.documentElement}function ui(t){return Fe()?t instanceof Node||t instanceof q(t).Node:!1}function Y(t){return Fe()?t instanceof Element||t instanceof q(t).Element:!1}function mt(t){return Fe()?t instanceof HTMLElement||t instanceof q(t).HTMLElement:!1}function ci(t){return!Fe()||typeof ShadowRoot>"u"?!1:t instanceof ShadowRoot||t instanceof q(t).ShadowRoot}function he(t){let{overflow:e,overflowX:o,overflowY:r,display:i}=Q(t);return/auto|scroll|overlay|hidden|clip/.test(e+r+o)&&i!=="inline"&&i!=="contents"}function hi(t){return/^(table|td|th)$/.test(Ut(t))}var xo=[":popover-open",":modal"];function de(t){if(typeof t.matches!="function")return!1;for(let e=0;e<xo.length;)try{if(t.matches(xo[e]))return!0;e++}catch{xo.splice(e,1)}return!1}var Vs=/transform|translate|scale|rotate|perspective|filter/,Ds=/paint|layout|strict|content/,Pt=t=>!!t&&t!=="none",$o;function jt(t){let e=Y(t)?Q(t):t;return Pt(e.transform)||Pt(e.translate)||Pt(e.scale)||Pt(e.rotate)||Pt(e.perspective)||!Ue()&&(Pt(e.backdropFilter)||Pt(e.filter))||Vs.test(e.willChange||"")||Ds.test(e.contain||"")}function di(t){let e=_t(t);for(;mt(e)&&!zt(e);){if(jt(e))return e;if(de(e))return null;e=_t(e)}return null}function Ue(){return $o==null&&($o=typeof CSS<"u"&&CSS.supports&&CSS.supports("-webkit-backdrop-filter","none")),$o}function zt(t){return/^(html|body|#document)$/.test(Ut(t))}function Q(t){return q(t).getComputedStyle(t)}function je(t){return Y(t)?{scrollLeft:t.scrollLeft,scrollTop:t.scrollTop}:{scrollLeft:t.scrollX,scrollTop:t.scrollY}}function _t(t){if(Ut(t)==="html")return t;let e=t.assignedSlot||t.parentNode||ci(t)&&t.host||st(t);return ci(e)?e.host:e}function pi(t){let e=_t(t);return zt(e)?(t.ownerDocument||t).body||st(t):mt(e)&&he(e)?e:pi(e)}function Lt(t,e,o){var r;e===void 0&&(e=[]),o===void 0&&(o=!0);let i=pi(t),s=i===((r=t.ownerDocument)==null?void 0:r.body)||i===st(t),n=q(i);if(s){let a=qe(n);return e.concat(n,n.visualViewport||[],i&&he(i)?i:[],a&&o?Lt(a):[])}else return e.concat(i,Lt(i,[],o))}function qe(t){return t.parent&&Object.getPrototypeOf(t.parent)?t.frameElement:null}function gi(t){let e=Q(t),o=parseFloat(e.width)||0,r=parseFloat(e.height)||0,i=mt(t),s=i?t.offsetWidth:o,n=i?t.offsetHeight:r,a=ae(o)!==s||ae(r)!==n;return a&&(o=s,r=n),{width:o,height:r,$:a}}function Co(t){return Y(t)?t:t.contextElement}function pe(t){let e=Co(t);if(!mt(e))return ft(1);let o=e.getBoundingClientRect(),{width:r,height:i,$:s}=gi(e),n=(s?ae(o.width):o.width)/r,a=(s?ae(o.height):o.height)/i;return{x:n&&Number.isFinite(n)?n:1,y:a&&Number.isFinite(a)?a:1}}var Bs=ft(0);function bi(t){let e=q(t);return!Ue()||!e.visualViewport?Bs:{x:e.visualViewport.offsetLeft,y:e.visualViewport.offsetTop}}function Hs(t,e,o){return e===void 0&&(e=!1),!!o&&e&&o===q(t)}function fe(t,e,o,r){e===void 0&&(e=!1),o===void 0&&(o=!1);let i=t.getBoundingClientRect(),s=Co(t),n=e&&(!r||Y(r))?pe(r||t):ft(1),a=Hs(s,o,r)?bi(s):ft(0),l=(i.left+a.x)/n.x,u=(i.top+a.y)/n.y,p=i.width/n.x,d=i.height/n.y;if(s&&r){let m=q(s),f=Y(r)?q(r):r,g=m,y=qe(g);for(;y&&f!==g;){let w=pe(y),S=y.getBoundingClientRect(),_=Q(y),T=S.left+(y.clientLeft+parseFloat(_.paddingLeft))*w.x,x=S.top+(y.clientTop+parseFloat(_.paddingTop))*w.y;l*=w.x,u*=w.y,p*=w.x,d*=w.y,l+=T,u+=x,g=q(y),y=qe(g)}}return Ot({width:p,height:d,x:l,y:u})}function We(t){return t.currentCSSZoom||1}function Ke(t,e){return e===void 0&&(e=t.getBoundingClientRect()),e.left+t.scrollLeft}function vi(t,e){let o=t.getBoundingClientRect(),r=o.left+e.scrollLeft-Ke(t,o),i=o.top+e.scrollTop;return{x:r,y:i}}function Is(t){let{elements:e,rect:o,offsetParent:r,strategy:i}=t,s=i==="fixed",n=st(r);if(r===n)return o;let a={scrollLeft:0,scrollTop:0},l=ft(1),u=0,p=0,d=mt(r);if((d||!s)&&((Ut(r)!=="body"||he(n))&&(a=je(r)),d)){let f=fe(r);l=pe(r),u=f.x+r.clientLeft*l.x,p=f.y+r.clientTop*l.y}let m=!d&&!s?vi(n,a):ft(0);return!Y(r)&&e&&(l=ft(We(e.floating))),{width:o.width*l.x,height:o.height*l.y,x:o.x*l.x-a.scrollLeft*(d?l.x:1)+u+m.x,y:o.y*l.y-a.scrollTop*(d?l.y:1)+p+m.y}}function Fs(t){return t.getClientRects?Array.from(t.getClientRects()):[]}function Us(t){let e=je(t),o=t.ownerDocument.body||t,r=nt(t.scrollWidth,t.clientWidth,o.scrollWidth,o.clientWidth),i=nt(t.scrollHeight,t.clientHeight,o.scrollHeight,o.clientHeight),s=-e.scrollLeft+Ke(t),n=-e.scrollTop;return Q(o).direction==="rtl"&&(s+=nt(t.clientWidth,o.clientWidth)-r),{width:r,height:i,x:s,y:n}}var js=25;function qs(t,e,o){o===void 0&&(o="viewport");let r=o==="layoutViewport",i=q(t),s=st(t),n=i.visualViewport,a=s.clientWidth,l=s.clientHeight,u=0,p=0;if(n){let g=!Ue()||e==="fixed";r?g||(u=-n.offsetLeft,p=-n.offsetTop):(a=n.width,l=n.height,g&&(u=n.offsetLeft,p=n.offsetTop))}let d=s.getBoundingClientRect(),m=Ke(s,d),f=i.document.compatMode==="BackCompat"?a-s.clientWidth:s.clientWidth-s.offsetWidth*We(s);if(m<=0&&f>0&&f/We(s.ownerDocument.body||s)<=js){let g=Q(s).scrollbarGutter;g&&g!=="auto"&&(a-=f)}return{width:a,height:l,x:u,y:p}}function Ws(t,e){let o=fe(t,!0,e==="fixed"),r=o.top+t.clientTop,i=o.left+t.clientLeft,s=pe(t),n=t.clientWidth*s.x,a=t.clientHeight*s.y,l=i*s.x,u=r*s.y;return{width:n,height:a,x:l,y:u}}function fi(t,e,o){let r;if(e==="viewport"||e==="layoutViewport")r=qs(t,o,e);else if(e==="document")r=Us(st(t));else if(Y(e))r=Ws(e,o);else{let i=bi(t);r={x:e.x-i.x,y:e.y-i.y,width:e.width,height:e.height}}return Ot(r)}function Ks(t,e){let o=e.get(t);if(o)return o;let r=Lt(t,[],!1).filter(a=>Y(a)&&!zt(a)),i=null,s=Q(t).position==="fixed",n=s?_t(t):t;for(;Y(n)&&!zt(n);){let a=Q(n),l=jt(n),u=i?i.position:s?"fixed":"";if(!l&&(u==="fixed"||u==="absolute"&&a.position==="static")?r=r.filter(d=>d!==n):i=a,de(n)){let d=Lt(n,[],!1);r=r.filter(m=>!d.includes(m));break}n=_t(n)}return e.set(t,r),r}function Gs(t){let{element:e,boundary:o,rootBoundary:r,strategy:i}=t,n=[...o==="clippingAncestors"?de(e)?[]:Ks(e,this._c):[].concat(o),r],a=fi(e,n[0],i),l=a.top,u=a.right,p=a.bottom,d=a.left;for(let m=1;m<n.length;m++){let f=fi(e,n[m],i);l=nt(f.top,l),u=pt(f.right,u),p=pt(f.bottom,p),d=nt(f.left,d)}return{width:u-d,height:p-l,x:d,y:l}}function Ys(t){let{width:e,height:o}=gi(t);return{width:e,height:o}}function Xs(t,e,o,r){let i=mt(e),s=st(e),n=o==="fixed",a=fe(t,!0,n,e),l={scrollLeft:0,scrollTop:0},u=0,p=0;if((i||!n)&&((Ut(e)!=="body"||he(s))&&(l=je(e)),i)){let f=fe(e,!0,n,e);u=f.x+e.clientLeft,p=f.y+e.clientTop}i||(u=Ke(s));let d=!i&&!n?vi(s,l):ft(0),m=Y(e)?1:We(r);return{x:(a.left+l.scrollLeft-u-d.x)/m,y:(a.top+l.scrollTop-p-d.y)/m,width:a.width/m,height:a.height/m}}function ko(t){return Q(t).position==="static"}function mi(t,e){if(!mt(t)||Q(t).position==="fixed")return null;if(e)return e(t);let o=t.offsetParent;return st(t)===o&&(o=o.ownerDocument.body),o}function yi(t,e){let o=q(t);if(de(t))return o;if(!mt(t)){let i=_t(t);for(;i&&!zt(i);){if(Y(i)&&!ko(i))return i;i=_t(i)}return o}let r=mi(t,e);for(;r&&hi(r)&&ko(r);)r=mi(r,e);return r&&zt(r)&&ko(r)&&!jt(r)?o:r||di(t)||o}var Zs=async function(t){let e=this.getOffsetParent||yi,o=this.getDimensions,r=await o(t.floating);return{reference:Xs(t.reference,await e(t.floating),t.strategy,t.floating),floating:{x:0,y:0,width:r.width,height:r.height}}};function Js(t){return Q(t).direction==="rtl"}var me={convertOffsetParentRelativeRectToViewportRelativeRect:Is,getDocumentElement:st,getClippingRect:Gs,getOffsetParent:yi,getElementRects:Zs,getClientRects:Fs,getDimensions:Ys,getScale:pe,isElement:Y,isRTL:Js};function wi(t,e){return t.x===e.x&&t.y===e.y&&t.width===e.width&&t.height===e.height}function Qs(t,e,o){let r=null,i,s=st(t);function n(){var p;clearTimeout(i),(p=r)==null||p.disconnect(),r=null}function a(p,d){p===void 0&&(p=!1),d===void 0&&(d=1),n();let m=t.getBoundingClientRect(),{left:f,top:g,width:y,height:w}=m;if(p||e(),!y||!w)return;let S=le(g),_=le(s.clientWidth-(f+y)),T=le(s.clientHeight-(g+w)),x=le(f),$={rootMargin:-S+"px "+-_+"px "+-T+"px "+-x+"px",threshold:ce(0,d,1)||1},O=!0;function H(Z){let z=Z[0].intersectionRatio;if(!wi(m,t.getBoundingClientRect()))return a();if(z!==d){if(!O)return a();z?a(!1,z):i=setTimeout(()=>{a(!1,1e-7)},1e3)}O=!1}try{r=new IntersectionObserver(H,{...$,root:s.ownerDocument})}catch{r=new IntersectionObserver(H,$)}r.observe(t)}let l=q(t),u=()=>a(o);return l.addEventListener("resize",u),a(!0),()=>{l.removeEventListener("resize",u),n()}}function _i(t,e,o,r){r===void 0&&(r={});let{ancestorScroll:i=!0,ancestorResize:s=!0,elementResize:n=typeof ResizeObserver=="function",layoutShift:a=typeof IntersectionObserver=="function",animationFrame:l=!1}=r,u=Co(t),p=i||s?[...u?Lt(u):[],...e?Lt(e):[]]:[];p.forEach(R=>{i&&R.addEventListener("scroll",o),s&&R.addEventListener("resize",o)});let d=u&&a?Qs(u,o,s):null,m=-1,f=null,g=-1,y=-1,w=!1;n&&(f=new ResizeObserver(R=>{let $=!1,O=!1;R.forEach(H=>{let{target:Z,contentRect:z}=H;if(Z!==e){$=!0,O=!0;return}w&&(w=!1,$=!0);let{width:lt,height:ct}=z;(lt!==g||ct!==y)&&($=!0),g=lt,y=ct}),$&&(f&&e&&(f.unobserve(e),cancelAnimationFrame(m),m=requestAnimationFrame(()=>{var H;(H=f)==null||H.observe(e)}),w=O),o())}),u&&!l&&f.observe(u),e&&f.observe(e));let S,_=null,T=!1;l&&x();function x(){let R=fe(t);_&&!wi(_,R)&&o(),_=R,T||(S=requestAnimationFrame(x))}return o(),()=>{var R;p.forEach($=>{i&&$.removeEventListener("scroll",o),s&&$.removeEventListener("resize",o)}),d?.(),(R=f)==null||R.disconnect(),f=null,l&&(T=!0,cancelAnimationFrame(S))}}var xi=ni;var $i=ai,ki=si,Ao=li;var Ci=ii;var Ai=(t,e,o)=>{let r=new Map,i=o??{},s={...me,...i.platform,_c:r};return ri(t,e,{...i,platform:s})};function Si(t){return tn(t)}function So(t){return t.assignedSlot?t.assignedSlot:t.parentNode instanceof ShadowRoot?t.parentNode.host:t.parentNode}function tn(t){for(let e=t;e;e=So(e))if(e instanceof Element&&getComputedStyle(e).display==="none")return null;for(let e=So(t);e;e=So(e)){if(!(e instanceof Element))continue;let o=getComputedStyle(e);if(o.display!=="contents"&&(o.position!=="static"||jt(o)||e.tagName==="BODY"))return e}return null}function en(t){return t!==null&&typeof t=="object"&&"getBoundingClientRect"in t&&("contextElement"in t?t.contextElement instanceof Element:!0)}var E=class extends L{constructor(){super(...arguments),this.localize=new J(this),this.active=!1,this.placement="top",this.strategy="absolute",this.distance=0,this.skidding=0,this.arrow=!1,this.arrowPlacement="anchor",this.arrowPadding=10,this.flip=!1,this.flipFallbackPlacements="",this.flipFallbackStrategy="best-fit",this.flipPadding=0,this.shift=!1,this.shiftPadding=0,this.autoSizePadding=0,this.hoverBridge=!1,this.updateHoverBridge=()=>{if(this.hoverBridge&&this.anchorEl){let t=this.anchorEl.getBoundingClientRect(),e=this.popup.getBoundingClientRect(),o=this.placement.includes("top")||this.placement.includes("bottom"),r=0,i=0,s=0,n=0,a=0,l=0,u=0,p=0;o?t.top<e.top?(r=t.left,i=t.bottom,s=t.right,n=t.bottom,a=e.left,l=e.top,u=e.right,p=e.top):(r=e.left,i=e.bottom,s=e.right,n=e.bottom,a=t.left,l=t.top,u=t.right,p=t.top):t.left<e.left?(r=t.right,i=t.top,s=e.left,n=e.top,a=t.right,l=t.bottom,u=e.left,p=e.bottom):(r=e.right,i=e.top,s=t.left,n=t.top,a=e.right,l=e.bottom,u=t.left,p=t.bottom),this.style.setProperty("--hover-bridge-top-left-x",`${r}px`),this.style.setProperty("--hover-bridge-top-left-y",`${i}px`),this.style.setProperty("--hover-bridge-top-right-x",`${s}px`),this.style.setProperty("--hover-bridge-top-right-y",`${n}px`),this.style.setProperty("--hover-bridge-bottom-left-x",`${a}px`),this.style.setProperty("--hover-bridge-bottom-left-y",`${l}px`),this.style.setProperty("--hover-bridge-bottom-right-x",`${u}px`),this.style.setProperty("--hover-bridge-bottom-right-y",`${p}px`)}}}async connectedCallback(){super.connectedCallback(),await this.updateComplete,this.start()}disconnectedCallback(){super.disconnectedCallback(),this.stop()}async updated(t){super.updated(t),t.has("active")&&(this.active?this.start():this.stop()),t.has("anchor")&&this.handleAnchorChange(),this.active&&(await this.updateComplete,this.reposition())}async handleAnchorChange(){if(await this.stop(),this.anchor&&typeof this.anchor=="string"){let t=this.getRootNode();this.anchorEl=t.getElementById(this.anchor)}else this.anchor instanceof Element||en(this.anchor)?this.anchorEl=this.anchor:this.anchorEl=this.querySelector('[slot="anchor"]');this.anchorEl instanceof HTMLSlotElement&&(this.anchorEl=this.anchorEl.assignedElements({flatten:!0})[0]),this.anchorEl&&this.active&&this.start()}start(){!this.anchorEl||!this.active||(this.cleanup=_i(this.anchorEl,this.popup,()=>{this.reposition()}))}async stop(){return new Promise(t=>{this.cleanup?(this.cleanup(),this.cleanup=void 0,this.removeAttribute("data-current-placement"),this.style.removeProperty("--auto-size-available-width"),this.style.removeProperty("--auto-size-available-height"),requestAnimationFrame(()=>t())):t()})}reposition(){if(!this.active||!this.anchorEl)return;let t=[xi({mainAxis:this.distance,crossAxis:this.skidding})];this.sync?t.push(Ao({apply:({rects:o})=>{let r=this.sync==="width"||this.sync==="both",i=this.sync==="height"||this.sync==="both";this.popup.style.width=r?`${o.reference.width}px`:"",this.popup.style.height=i?`${o.reference.height}px`:""}})):(this.popup.style.width="",this.popup.style.height=""),this.flip&&t.push(ki({boundary:this.flipBoundary,fallbackPlacements:this.flipFallbackPlacements,fallbackStrategy:this.flipFallbackStrategy==="best-fit"?"bestFit":"initialPlacement",padding:this.flipPadding})),this.shift&&t.push($i({boundary:this.shiftBoundary,padding:this.shiftPadding})),this.autoSize?t.push(Ao({boundary:this.autoSizeBoundary,padding:this.autoSizePadding,apply:({availableWidth:o,availableHeight:r})=>{this.autoSize==="vertical"||this.autoSize==="both"?this.style.setProperty("--auto-size-available-height",`${r}px`):this.style.removeProperty("--auto-size-available-height"),this.autoSize==="horizontal"||this.autoSize==="both"?this.style.setProperty("--auto-size-available-width",`${o}px`):this.style.removeProperty("--auto-size-available-width")}})):(this.style.removeProperty("--auto-size-available-width"),this.style.removeProperty("--auto-size-available-height")),this.arrow&&t.push(Ci({element:this.arrowEl,padding:this.arrowPadding}));let e=this.strategy==="absolute"?o=>me.getOffsetParent(o,Si):me.getOffsetParent;Ai(this.anchorEl,this.popup,{placement:this.placement,middleware:t,strategy:this.strategy,platform:yt(G({},me),{getOffsetParent:e})}).then(({x:o,y:r,middlewareData:i,placement:s})=>{let n=this.localize.dir()==="rtl",a={top:"bottom",right:"left",bottom:"top",left:"right"}[s.split("-")[0]];if(this.setAttribute("data-current-placement",s),Object.assign(this.popup.style,{left:`${o}px`,top:`${r}px`}),this.arrow){let l=i.arrow.x,u=i.arrow.y,p="",d="",m="",f="";if(this.arrowPlacement==="start"){let g=typeof l=="number"?`calc(${this.arrowPadding}px - var(--arrow-padding-offset))`:"";p=typeof u=="number"?`calc(${this.arrowPadding}px - var(--arrow-padding-offset))`:"",d=n?g:"",f=n?"":g}else if(this.arrowPlacement==="end"){let g=typeof l=="number"?`calc(${this.arrowPadding}px - var(--arrow-padding-offset))`:"";d=n?"":g,f=n?g:"",m=typeof u=="number"?`calc(${this.arrowPadding}px - var(--arrow-padding-offset))`:""}else this.arrowPlacement==="center"?(f=typeof l=="number"?"calc(50% - var(--arrow-size-diagonal))":"",p=typeof u=="number"?"calc(50% - var(--arrow-size-diagonal))":""):(f=typeof l=="number"?`${l}px`:"",p=typeof u=="number"?`${u}px`:"");Object.assign(this.arrowEl.style,{top:p,right:d,bottom:m,left:f,[a]:"calc(var(--arrow-size-diagonal) * -1)"})}}),requestAnimationFrame(()=>this.updateHoverBridge()),this.emit("sl-reposition")}render(){return C`
      <slot name="anchor" @slotchange=${this.handleAnchorChange}></slot>

      <span
        part="hover-bridge"
        class=${K({"popup-hover-bridge":!0,"popup-hover-bridge--visible":this.hoverBridge&&this.active})}
      ></span>

      <div
        part="popup"
        class=${K({popup:!0,"popup--active":this.active,"popup--fixed":this.strategy==="fixed","popup--has-arrow":this.arrow})}
      >
        <slot></slot>
        ${this.arrow?C`<div part="arrow" class="popup__arrow" role="presentation"></div>`:""}
      </div>
    `}};E.styles=[D,Zr];c([N(".popup")],E.prototype,"popup",2);c([N(".popup__arrow")],E.prototype,"arrowEl",2);c([h()],E.prototype,"anchor",2);c([h({type:Boolean,reflect:!0})],E.prototype,"active",2);c([h({reflect:!0})],E.prototype,"placement",2);c([h({reflect:!0})],E.prototype,"strategy",2);c([h({type:Number})],E.prototype,"distance",2);c([h({type:Number})],E.prototype,"skidding",2);c([h({type:Boolean})],E.prototype,"arrow",2);c([h({attribute:"arrow-placement"})],E.prototype,"arrowPlacement",2);c([h({attribute:"arrow-padding",type:Number})],E.prototype,"arrowPadding",2);c([h({type:Boolean})],E.prototype,"flip",2);c([h({attribute:"flip-fallback-placements",converter:{fromAttribute:t=>t.split(" ").map(e=>e.trim()).filter(e=>e!==""),toAttribute:t=>t.join(" ")}})],E.prototype,"flipFallbackPlacements",2);c([h({attribute:"flip-fallback-strategy"})],E.prototype,"flipFallbackStrategy",2);c([h({type:Object})],E.prototype,"flipBoundary",2);c([h({attribute:"flip-padding",type:Number})],E.prototype,"flipPadding",2);c([h({type:Boolean})],E.prototype,"shift",2);c([h({type:Object})],E.prototype,"shiftBoundary",2);c([h({attribute:"shift-padding",type:Number})],E.prototype,"shiftPadding",2);c([h({attribute:"auto-size"})],E.prototype,"autoSize",2);c([h()],E.prototype,"sync",2);c([h({type:Object})],E.prototype,"autoSizeBoundary",2);c([h({attribute:"auto-size-padding",type:Number})],E.prototype,"autoSizePadding",2);c([h({attribute:"hover-bridge",type:Boolean})],E.prototype,"hoverBridge",2);var Ti=new Map,on=new WeakMap;function rn(t){return t??{keyframes:[],options:{duration:0}}}function Ei(t,e){return e.toLowerCase()==="rtl"?{keyframes:t.rtlKeyframes||t.keyframes,options:t.options}:t}function Eo(t,e){Ti.set(t,rn(e))}function To(t,e,o){let r=on.get(t);if(r?.[e])return Ei(r[e],o.dir);let i=Ti.get(e);return i?Ei(i,o.dir):{keyframes:[],options:{duration:0}}}function Ro(t,e){return new Promise(o=>{function r(i){i.target===t&&(t.removeEventListener(e,r),o())}t.addEventListener(e,r)})}function Mo(t,e,o){return new Promise(r=>{if(o?.duration===1/0)throw new Error("Promise-based animations must be finite.");let i=t.animate(e,yt(G({},o),{duration:sn()?0:o.duration}));i.addEventListener("cancel",r,{once:!0}),i.addEventListener("finish",r,{once:!0})})}function sn(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches}function Oo(t){return Promise.all(t.getAnimations().map(e=>new Promise(o=>{e.cancel(),requestAnimationFrame(o)})))}var I=class extends L{constructor(){super(...arguments),this.localize=new J(this),this.open=!1,this.placement="bottom-start",this.disabled=!1,this.stayOpenOnSelect=!1,this.distance=0,this.skidding=0,this.hoist=!1,this.sync=void 0,this.handleKeyDown=t=>{this.open&&t.key==="Escape"&&(t.stopPropagation(),this.hide(),this.focusOnTrigger())},this.handleDocumentKeyDown=t=>{var e;if(t.key==="Escape"&&this.open&&!this.closeWatcher){t.stopPropagation(),this.focusOnTrigger(),this.hide();return}if(t.key==="Tab"){if(this.open&&((e=document.activeElement)==null?void 0:e.tagName.toLowerCase())==="sl-menu-item"){t.preventDefault(),this.hide(),this.focusOnTrigger();return}let o=(r,i)=>{if(!r)return null;let s=r.closest(i);if(s)return s;let n=r.getRootNode();return n instanceof ShadowRoot?o(n.host,i):null};setTimeout(()=>{var r;let i=((r=this.containingElement)==null?void 0:r.getRootNode())instanceof ShadowRoot?Gr():document.activeElement;(!this.containingElement||o(i,this.containingElement.tagName.toLowerCase())!==this.containingElement)&&this.hide()})}},this.handleDocumentMouseDown=t=>{let e=t.composedPath();this.containingElement&&!e.includes(this.containingElement)&&this.hide()},this.handlePanelSelect=t=>{let e=t.target;!this.stayOpenOnSelect&&e.tagName.toLowerCase()==="sl-menu"&&(this.hide(),this.focusOnTrigger())}}connectedCallback(){super.connectedCallback(),this.containingElement||(this.containingElement=this)}firstUpdated(){this.panel.hidden=!this.open,this.open&&(this.addOpenListeners(),this.popup.active=!0)}disconnectedCallback(){super.disconnectedCallback(),this.removeOpenListeners(),this.hide()}focusOnTrigger(){let t=this.trigger.assignedElements({flatten:!0})[0];typeof t?.focus=="function"&&t.focus()}getMenu(){return this.panel.assignedElements({flatten:!0}).find(t=>t.tagName.toLowerCase()==="sl-menu")}handleTriggerClick(){this.open?this.hide():(this.show(),this.focusOnTrigger())}async handleTriggerKeyDown(t){if([" ","Enter"].includes(t.key)){t.preventDefault(),this.handleTriggerClick();return}let e=this.getMenu();if(e){let o=e.getAllItems(),r=o[0],i=o[o.length-1];["ArrowDown","ArrowUp","Home","End"].includes(t.key)&&(t.preventDefault(),this.open||(this.show(),await this.updateComplete),o.length>0&&this.updateComplete.then(()=>{(t.key==="ArrowDown"||t.key==="Home")&&(e.setCurrentItem(r),r.focus()),(t.key==="ArrowUp"||t.key==="End")&&(e.setCurrentItem(i),i.focus())}))}}handleTriggerKeyUp(t){t.key===" "&&t.preventDefault()}handleTriggerSlotChange(){this.updateAccessibleTrigger()}updateAccessibleTrigger(){let e=this.trigger.assignedElements({flatten:!0}).find(r=>Xr(r).start),o;if(e){switch(e.tagName.toLowerCase()){case"sl-button":case"sl-icon-button":o=e.button;break;default:o=e}o.setAttribute("aria-haspopup","true"),o.setAttribute("aria-expanded",this.open?"true":"false")}}async show(){if(!this.open)return this.open=!0,Ro(this,"sl-after-show")}async hide(){if(this.open)return this.open=!1,Ro(this,"sl-after-hide")}reposition(){this.popup.reposition()}addOpenListeners(){var t;this.panel.addEventListener("sl-select",this.handlePanelSelect),"CloseWatcher"in window?((t=this.closeWatcher)==null||t.destroy(),this.closeWatcher=new CloseWatcher,this.closeWatcher.onclose=()=>{this.hide(),this.focusOnTrigger()}):this.panel.addEventListener("keydown",this.handleKeyDown),document.addEventListener("keydown",this.handleDocumentKeyDown),document.addEventListener("mousedown",this.handleDocumentMouseDown)}removeOpenListeners(){var t;this.panel&&(this.panel.removeEventListener("sl-select",this.handlePanelSelect),this.panel.removeEventListener("keydown",this.handleKeyDown)),document.removeEventListener("keydown",this.handleDocumentKeyDown),document.removeEventListener("mousedown",this.handleDocumentMouseDown),(t=this.closeWatcher)==null||t.destroy()}async handleOpenChange(){if(this.disabled){this.open=!1;return}if(this.updateAccessibleTrigger(),this.open){this.emit("sl-show"),this.addOpenListeners(),await Oo(this),this.panel.hidden=!1,this.popup.active=!0;let{keyframes:t,options:e}=To(this,"dropdown.show",{dir:this.localize.dir()});await Mo(this.popup.popup,t,e),this.emit("sl-after-show")}else{this.emit("sl-hide"),this.removeOpenListeners(),await Oo(this);let{keyframes:t,options:e}=To(this,"dropdown.hide",{dir:this.localize.dir()});await Mo(this.popup.popup,t,e),this.panel.hidden=!0,this.popup.active=!1,this.emit("sl-after-hide")}}render(){return C`
      <sl-popup
        part="base"
        exportparts="popup:base__popup"
        id="dropdown"
        placement=${this.placement}
        distance=${this.distance}
        skidding=${this.skidding}
        strategy=${this.hoist?"fixed":"absolute"}
        flip
        shift
        auto-size="vertical"
        auto-size-padding="10"
        sync=${k(this.sync?this.sync:void 0)}
        class=${K({dropdown:!0,"dropdown--open":this.open})}
      >
        <slot
          name="trigger"
          slot="anchor"
          part="trigger"
          class="dropdown__trigger"
          @click=${this.handleTriggerClick}
          @keydown=${this.handleTriggerKeyDown}
          @keyup=${this.handleTriggerKeyUp}
          @slotchange=${this.handleTriggerSlotChange}
        ></slot>

        <div aria-hidden=${this.open?"false":"true"} aria-labelledby="dropdown">
          <slot part="panel" class="dropdown__panel"></slot>
        </div>
      </sl-popup>
    `}};I.styles=[D,qr];I.dependencies={"sl-popup":E};c([N(".dropdown")],I.prototype,"popup",2);c([N(".dropdown__trigger")],I.prototype,"trigger",2);c([N(".dropdown__panel")],I.prototype,"panel",2);c([h({type:Boolean,reflect:!0})],I.prototype,"open",2);c([h({reflect:!0})],I.prototype,"placement",2);c([h({type:Boolean,reflect:!0})],I.prototype,"disabled",2);c([h({attribute:"stay-open-on-select",type:Boolean,reflect:!0})],I.prototype,"stayOpenOnSelect",2);c([h({attribute:!1})],I.prototype,"containingElement",2);c([h({type:Number})],I.prototype,"distance",2);c([h({type:Number})],I.prototype,"skidding",2);c([h({type:Boolean})],I.prototype,"hoist",2);c([h({reflect:!0})],I.prototype,"sync",2);c([j("open",{waitUntilFirstUpdate:!0})],I.prototype,"handleOpenChange",1);Eo("dropdown.show",{keyframes:[{opacity:0,scale:.9},{opacity:1,scale:1}],options:{duration:100,easing:"ease"}});Eo("dropdown.hide",{keyframes:[{opacity:1,scale:1},{opacity:0,scale:.9}],options:{duration:100,easing:"ease"}});var Ri=M`
  :host {
    --grid-width: 280px;
    --grid-height: 200px;
    --grid-handle-size: 16px;
    --slider-height: 15px;
    --slider-handle-size: 17px;
    --swatch-size: 25px;

    display: inline-block;
  }

  .color-picker {
    width: var(--grid-width);
    font-family: var(--sl-font-sans);
    font-size: var(--sl-font-size-medium);
    font-weight: var(--sl-font-weight-normal);
    color: var(--color);
    background-color: var(--sl-panel-background-color);
    border-radius: var(--sl-border-radius-medium);
    user-select: none;
    -webkit-user-select: none;
  }

  .color-picker--inline {
    border: solid var(--sl-panel-border-width) var(--sl-panel-border-color);
  }

  .color-picker--inline:focus-visible {
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .color-picker__grid {
    position: relative;
    height: var(--grid-height);
    background-image: linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 1) 100%),
      linear-gradient(to right, #fff 0%, rgba(255, 255, 255, 0) 100%);
    border-top-left-radius: var(--sl-border-radius-medium);
    border-top-right-radius: var(--sl-border-radius-medium);
    cursor: crosshair;
    forced-color-adjust: none;
  }

  .color-picker__grid-handle {
    position: absolute;
    width: var(--grid-handle-size);
    height: var(--grid-handle-size);
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
    border: solid 2px white;
    margin-top: calc(var(--grid-handle-size) / -2);
    margin-left: calc(var(--grid-handle-size) / -2);
    transition: var(--sl-transition-fast) scale;
  }

  .color-picker__grid-handle--dragging {
    cursor: none;
    scale: 1.5;
  }

  .color-picker__grid-handle:focus-visible {
    outline: var(--sl-focus-ring);
  }

  .color-picker__controls {
    padding: var(--sl-spacing-small);
    display: flex;
    align-items: center;
  }

  .color-picker__sliders {
    flex: 1 1 auto;
  }

  .color-picker__slider {
    position: relative;
    height: var(--slider-height);
    border-radius: var(--sl-border-radius-pill);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.2);
    forced-color-adjust: none;
  }

  .color-picker__slider:not(:last-of-type) {
    margin-bottom: var(--sl-spacing-small);
  }

  .color-picker__slider-handle {
    position: absolute;
    top: calc(50% - var(--slider-handle-size) / 2);
    width: var(--slider-handle-size);
    height: var(--slider-handle-size);
    background-color: white;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
    margin-left: calc(var(--slider-handle-size) / -2);
  }

  .color-picker__slider-handle:focus-visible {
    outline: var(--sl-focus-ring);
  }

  .color-picker__hue {
    background-image: linear-gradient(
      to right,
      rgb(255, 0, 0) 0%,
      rgb(255, 255, 0) 17%,
      rgb(0, 255, 0) 33%,
      rgb(0, 255, 255) 50%,
      rgb(0, 0, 255) 67%,
      rgb(255, 0, 255) 83%,
      rgb(255, 0, 0) 100%
    );
  }

  .color-picker__alpha .color-picker__alpha-gradient {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }

  .color-picker__preview {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: relative;
    width: 2.25rem;
    height: 2.25rem;
    border: none;
    border-radius: var(--sl-border-radius-circle);
    background: none;
    margin-left: var(--sl-spacing-small);
    cursor: copy;
    forced-color-adjust: none;
  }

  .color-picker__preview:before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.2);

    /* We use a custom property in lieu of currentColor because of https://bugs.webkit.org/show_bug.cgi?id=216780 */
    background-color: var(--preview-color);
  }

  .color-picker__preview:focus-visible {
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .color-picker__preview-color {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border: solid 1px rgba(0, 0, 0, 0.125);
  }

  .color-picker__preview-color--copied {
    animation: pulse 0.75s;
  }

  @keyframes pulse {
    0% {
      box-shadow: 0 0 0 0 var(--sl-color-primary-500);
    }
    70% {
      box-shadow: 0 0 0 0.5rem transparent;
    }
    100% {
      box-shadow: 0 0 0 0 transparent;
    }
  }

  .color-picker__user-input {
    display: flex;
    padding: 0 var(--sl-spacing-small) var(--sl-spacing-small) var(--sl-spacing-small);
  }

  .color-picker__user-input sl-input {
    min-width: 0; /* fix input width in Safari */
    flex: 1 1 auto;
  }

  .color-picker__user-input sl-button-group {
    margin-left: var(--sl-spacing-small);
  }

  .color-picker__user-input sl-button {
    min-width: 3.25rem;
    max-width: 3.25rem;
    font-size: 1rem;
  }

  .color-picker__swatches {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    grid-gap: 0.5rem;
    justify-items: center;
    border-top: solid 1px var(--sl-color-neutral-200);
    padding: var(--sl-spacing-small);
    forced-color-adjust: none;
  }

  .color-picker__swatch {
    position: relative;
    width: var(--swatch-size);
    height: var(--swatch-size);
    border-radius: var(--sl-border-radius-small);
  }

  .color-picker__swatch .color-picker__swatch-color {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border: solid 1px rgba(0, 0, 0, 0.125);
    border-radius: inherit;
    cursor: pointer;
  }

  .color-picker__swatch:focus-visible {
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .color-picker__transparent-bg {
    background-image: linear-gradient(45deg, var(--sl-color-neutral-300) 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, var(--sl-color-neutral-300) 75%),
      linear-gradient(45deg, transparent 75%, var(--sl-color-neutral-300) 75%),
      linear-gradient(45deg, var(--sl-color-neutral-300) 25%, transparent 25%);
    background-size: 10px 10px;
    background-position:
      0 0,
      0 0,
      -5px -5px,
      5px 5px;
  }

  .color-picker--disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .color-picker--disabled .color-picker__grid,
  .color-picker--disabled .color-picker__grid-handle,
  .color-picker--disabled .color-picker__slider,
  .color-picker--disabled .color-picker__slider-handle,
  .color-picker--disabled .color-picker__preview,
  .color-picker--disabled .color-picker__swatch,
  .color-picker--disabled .color-picker__swatch-color {
    pointer-events: none;
  }

  /*
   * Color dropdown
   */

  .color-dropdown::part(panel) {
    max-height: none;
    background-color: var(--sl-panel-background-color);
    border: solid var(--sl-panel-border-width) var(--sl-panel-border-color);
    border-radius: var(--sl-border-radius-medium);
    overflow: visible;
  }

  .color-dropdown__trigger {
    display: inline-block;
    position: relative;
    background-color: transparent;
    border: none;
    cursor: pointer;
    forced-color-adjust: none;
  }

  .color-dropdown__trigger.color-dropdown__trigger--small {
    width: var(--sl-input-height-small);
    height: var(--sl-input-height-small);
    border-radius: var(--sl-border-radius-circle);
  }

  .color-dropdown__trigger.color-dropdown__trigger--medium {
    width: var(--sl-input-height-medium);
    height: var(--sl-input-height-medium);
    border-radius: var(--sl-border-radius-circle);
  }

  .color-dropdown__trigger.color-dropdown__trigger--large {
    width: var(--sl-input-height-large);
    height: var(--sl-input-height-large);
    border-radius: var(--sl-border-radius-circle);
  }

  .color-dropdown__trigger:before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    background-color: currentColor;
    box-shadow:
      inset 0 0 0 2px var(--sl-input-border-color),
      inset 0 0 0 4px var(--sl-color-neutral-0);
  }

  .color-dropdown__trigger--empty:before {
    background-color: transparent;
  }

  .color-dropdown__trigger:focus-visible {
    outline: none;
  }

  .color-dropdown__trigger:focus-visible:not(.color-dropdown__trigger--disabled) {
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .color-dropdown__trigger.color-dropdown__trigger--disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;function X(t,e,o){let r=i=>Object.is(i,-0)?0:i;return t<e?r(e):t>o?r(o):r(t)}var Mi=M`
  :host {
    display: inline-block;
  }

  .button-group {
    display: flex;
    flex-wrap: nowrap;
  }
`;var qt=class extends L{constructor(){super(...arguments),this.disableRole=!1,this.label=""}handleFocus(t){let e=ge(t.target);e?.toggleAttribute("data-sl-button-group__button--focus",!0)}handleBlur(t){let e=ge(t.target);e?.toggleAttribute("data-sl-button-group__button--focus",!1)}handleMouseOver(t){let e=ge(t.target);e?.toggleAttribute("data-sl-button-group__button--hover",!0)}handleMouseOut(t){let e=ge(t.target);e?.toggleAttribute("data-sl-button-group__button--hover",!1)}handleSlotChange(){let t=[...this.defaultSlot.assignedElements({flatten:!0})];t.forEach(e=>{let o=t.indexOf(e),r=ge(e);r&&(r.toggleAttribute("data-sl-button-group__button",!0),r.toggleAttribute("data-sl-button-group__button--first",o===0),r.toggleAttribute("data-sl-button-group__button--inner",o>0&&o<t.length-1),r.toggleAttribute("data-sl-button-group__button--last",o===t.length-1),r.toggleAttribute("data-sl-button-group__button--radio",r.tagName.toLowerCase()==="sl-radio-button"))})}render(){return C`
      <div
        part="base"
        class="button-group"
        role="${this.disableRole?"presentation":"group"}"
        aria-label=${this.label}
        @focusout=${this.handleBlur}
        @focusin=${this.handleFocus}
        @mouseover=${this.handleMouseOver}
        @mouseout=${this.handleMouseOut}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
      </div>
    `}};qt.styles=[D,Mi];c([N("slot")],qt.prototype,"defaultSlot",2);c([B()],qt.prototype,"disableRole",2);c([h()],qt.prototype,"label",2);function ge(t){var e;let o="sl-button, sl-radio-button";return(e=t.closest(o))!=null?e:t.querySelector(o)}var Oi=M`
  :host {
    --track-width: 2px;
    --track-color: rgb(128 128 128 / 25%);
    --indicator-color: var(--sl-color-primary-600);
    --speed: 2s;

    display: inline-flex;
    width: 1em;
    height: 1em;
    flex: none;
  }

  .spinner {
    flex: 1 1 auto;
    height: 100%;
    width: 100%;
  }

  .spinner__track,
  .spinner__indicator {
    fill: none;
    stroke-width: var(--track-width);
    r: calc(0.5em - var(--track-width) / 2);
    cx: 0.5em;
    cy: 0.5em;
    transform-origin: 50% 50%;
  }

  .spinner__track {
    stroke: var(--track-color);
    transform-origin: 0% 0%;
  }

  .spinner__indicator {
    stroke: var(--indicator-color);
    stroke-linecap: round;
    stroke-dasharray: 150% 75%;
    animation: spin var(--speed) linear infinite;
  }

  @keyframes spin {
    0% {
      transform: rotate(0deg);
      stroke-dasharray: 0.05em, 3em;
    }

    50% {
      transform: rotate(450deg);
      stroke-dasharray: 1.375em, 1.375em;
    }

    100% {
      transform: rotate(1080deg);
      stroke-dasharray: 0.05em, 3em;
    }
  }
`;var Po=class extends L{constructor(){super(...arguments),this.localize=new J(this)}render(){return C`
      <svg part="base" class="spinner" role="progressbar" aria-label=${this.localize.term("loading")}>
        <circle class="spinner__track"></circle>
        <circle class="spinner__indicator"></circle>
      </svg>
    `}};Po.styles=[D,Oi];var Pi=M`
  :host {
    display: inline-block;
    position: relative;
    width: auto;
    cursor: pointer;
  }

  .button {
    display: inline-flex;
    align-items: stretch;
    justify-content: center;
    width: 100%;
    border-style: solid;
    border-width: var(--sl-input-border-width);
    font-family: var(--sl-input-font-family);
    font-weight: var(--sl-font-weight-semibold);
    text-decoration: none;
    user-select: none;
    -webkit-user-select: none;
    white-space: nowrap;
    vertical-align: middle;
    padding: 0;
    transition:
      var(--sl-transition-x-fast) background-color,
      var(--sl-transition-x-fast) color,
      var(--sl-transition-x-fast) border,
      var(--sl-transition-x-fast) box-shadow;
    cursor: inherit;
  }

  .button::-moz-focus-inner {
    border: 0;
  }

  .button:focus {
    outline: none;
  }

  .button:focus-visible {
    outline: var(--sl-focus-ring);
    outline-offset: var(--sl-focus-ring-offset);
  }

  .button--disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* When disabled, prevent mouse events from bubbling up from children */
  .button--disabled * {
    pointer-events: none;
  }

  .button__prefix,
  .button__suffix {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    pointer-events: none;
  }

  .button__label {
    display: inline-block;
  }

  .button__label::slotted(sl-icon) {
    vertical-align: -2px;
  }

  /*
   * Standard buttons
   */

  /* Default */
  .button--standard.button--default {
    background-color: var(--sl-color-neutral-0);
    border-color: var(--sl-input-border-color);
    color: var(--sl-color-neutral-700);
  }

  .button--standard.button--default:hover:not(.button--disabled) {
    background-color: var(--sl-color-primary-50);
    border-color: var(--sl-color-primary-300);
    color: var(--sl-color-primary-700);
  }

  .button--standard.button--default:active:not(.button--disabled) {
    background-color: var(--sl-color-primary-100);
    border-color: var(--sl-color-primary-400);
    color: var(--sl-color-primary-700);
  }

  /* Primary */
  .button--standard.button--primary {
    background-color: var(--sl-color-primary-600);
    border-color: var(--sl-color-primary-600);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--primary:hover:not(.button--disabled) {
    background-color: var(--sl-color-primary-500);
    border-color: var(--sl-color-primary-500);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--primary:active:not(.button--disabled) {
    background-color: var(--sl-color-primary-600);
    border-color: var(--sl-color-primary-600);
    color: var(--sl-color-neutral-0);
  }

  /* Success */
  .button--standard.button--success {
    background-color: var(--sl-color-success-600);
    border-color: var(--sl-color-success-600);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--success:hover:not(.button--disabled) {
    background-color: var(--sl-color-success-500);
    border-color: var(--sl-color-success-500);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--success:active:not(.button--disabled) {
    background-color: var(--sl-color-success-600);
    border-color: var(--sl-color-success-600);
    color: var(--sl-color-neutral-0);
  }

  /* Neutral */
  .button--standard.button--neutral {
    background-color: var(--sl-color-neutral-600);
    border-color: var(--sl-color-neutral-600);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--neutral:hover:not(.button--disabled) {
    background-color: var(--sl-color-neutral-500);
    border-color: var(--sl-color-neutral-500);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--neutral:active:not(.button--disabled) {
    background-color: var(--sl-color-neutral-600);
    border-color: var(--sl-color-neutral-600);
    color: var(--sl-color-neutral-0);
  }

  /* Warning */
  .button--standard.button--warning {
    background-color: var(--sl-color-warning-600);
    border-color: var(--sl-color-warning-600);
    color: var(--sl-color-neutral-0);
  }
  .button--standard.button--warning:hover:not(.button--disabled) {
    background-color: var(--sl-color-warning-500);
    border-color: var(--sl-color-warning-500);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--warning:active:not(.button--disabled) {
    background-color: var(--sl-color-warning-600);
    border-color: var(--sl-color-warning-600);
    color: var(--sl-color-neutral-0);
  }

  /* Danger */
  .button--standard.button--danger {
    background-color: var(--sl-color-danger-600);
    border-color: var(--sl-color-danger-600);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--danger:hover:not(.button--disabled) {
    background-color: var(--sl-color-danger-500);
    border-color: var(--sl-color-danger-500);
    color: var(--sl-color-neutral-0);
  }

  .button--standard.button--danger:active:not(.button--disabled) {
    background-color: var(--sl-color-danger-600);
    border-color: var(--sl-color-danger-600);
    color: var(--sl-color-neutral-0);
  }

  /*
   * Outline buttons
   */

  .button--outline {
    background: none;
    border: solid 1px;
  }

  /* Default */
  .button--outline.button--default {
    border-color: var(--sl-input-border-color);
    color: var(--sl-color-neutral-700);
  }

  .button--outline.button--default:hover:not(.button--disabled),
  .button--outline.button--default.button--checked:not(.button--disabled) {
    border-color: var(--sl-color-primary-600);
    background-color: var(--sl-color-primary-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--default:active:not(.button--disabled) {
    border-color: var(--sl-color-primary-700);
    background-color: var(--sl-color-primary-700);
    color: var(--sl-color-neutral-0);
  }

  /* Primary */
  .button--outline.button--primary {
    border-color: var(--sl-color-primary-600);
    color: var(--sl-color-primary-600);
  }

  .button--outline.button--primary:hover:not(.button--disabled),
  .button--outline.button--primary.button--checked:not(.button--disabled) {
    background-color: var(--sl-color-primary-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--primary:active:not(.button--disabled) {
    border-color: var(--sl-color-primary-700);
    background-color: var(--sl-color-primary-700);
    color: var(--sl-color-neutral-0);
  }

  /* Success */
  .button--outline.button--success {
    border-color: var(--sl-color-success-600);
    color: var(--sl-color-success-600);
  }

  .button--outline.button--success:hover:not(.button--disabled),
  .button--outline.button--success.button--checked:not(.button--disabled) {
    background-color: var(--sl-color-success-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--success:active:not(.button--disabled) {
    border-color: var(--sl-color-success-700);
    background-color: var(--sl-color-success-700);
    color: var(--sl-color-neutral-0);
  }

  /* Neutral */
  .button--outline.button--neutral {
    border-color: var(--sl-color-neutral-600);
    color: var(--sl-color-neutral-600);
  }

  .button--outline.button--neutral:hover:not(.button--disabled),
  .button--outline.button--neutral.button--checked:not(.button--disabled) {
    background-color: var(--sl-color-neutral-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--neutral:active:not(.button--disabled) {
    border-color: var(--sl-color-neutral-700);
    background-color: var(--sl-color-neutral-700);
    color: var(--sl-color-neutral-0);
  }

  /* Warning */
  .button--outline.button--warning {
    border-color: var(--sl-color-warning-600);
    color: var(--sl-color-warning-600);
  }

  .button--outline.button--warning:hover:not(.button--disabled),
  .button--outline.button--warning.button--checked:not(.button--disabled) {
    background-color: var(--sl-color-warning-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--warning:active:not(.button--disabled) {
    border-color: var(--sl-color-warning-700);
    background-color: var(--sl-color-warning-700);
    color: var(--sl-color-neutral-0);
  }

  /* Danger */
  .button--outline.button--danger {
    border-color: var(--sl-color-danger-600);
    color: var(--sl-color-danger-600);
  }

  .button--outline.button--danger:hover:not(.button--disabled),
  .button--outline.button--danger.button--checked:not(.button--disabled) {
    background-color: var(--sl-color-danger-600);
    color: var(--sl-color-neutral-0);
  }

  .button--outline.button--danger:active:not(.button--disabled) {
    border-color: var(--sl-color-danger-700);
    background-color: var(--sl-color-danger-700);
    color: var(--sl-color-neutral-0);
  }

  @media (forced-colors: active) {
    .button.button--outline.button--checked:not(.button--disabled) {
      outline: solid 2px transparent;
    }
  }

  /*
   * Text buttons
   */

  .button--text {
    background-color: transparent;
    border-color: transparent;
    color: var(--sl-color-primary-600);
  }

  .button--text:hover:not(.button--disabled) {
    background-color: transparent;
    border-color: transparent;
    color: var(--sl-color-primary-500);
  }

  .button--text:focus-visible:not(.button--disabled) {
    background-color: transparent;
    border-color: transparent;
    color: var(--sl-color-primary-500);
  }

  .button--text:active:not(.button--disabled) {
    background-color: transparent;
    border-color: transparent;
    color: var(--sl-color-primary-700);
  }

  /*
   * Size modifiers
   */

  .button--small {
    height: auto;
    min-height: var(--sl-input-height-small);
    font-size: var(--sl-button-font-size-small);
    line-height: calc(var(--sl-input-height-small) - var(--sl-input-border-width) * 2);
    border-radius: var(--sl-input-border-radius-small);
  }

  .button--medium {
    height: auto;
    min-height: var(--sl-input-height-medium);
    font-size: var(--sl-button-font-size-medium);
    line-height: calc(var(--sl-input-height-medium) - var(--sl-input-border-width) * 2);
    border-radius: var(--sl-input-border-radius-medium);
  }

  .button--large {
    height: auto;
    min-height: var(--sl-input-height-large);
    font-size: var(--sl-button-font-size-large);
    line-height: calc(var(--sl-input-height-large) - var(--sl-input-border-width) * 2);
    border-radius: var(--sl-input-border-radius-large);
  }

  /*
   * Pill modifier
   */

  .button--pill.button--small {
    border-radius: var(--sl-input-height-small);
  }

  .button--pill.button--medium {
    border-radius: var(--sl-input-height-medium);
  }

  .button--pill.button--large {
    border-radius: var(--sl-input-height-large);
  }

  /*
   * Circle modifier
   */

  .button--circle {
    padding-left: 0;
    padding-right: 0;
  }

  .button--circle.button--small {
    width: var(--sl-input-height-small);
    border-radius: 50%;
  }

  .button--circle.button--medium {
    width: var(--sl-input-height-medium);
    border-radius: 50%;
  }

  .button--circle.button--large {
    width: var(--sl-input-height-large);
    border-radius: 50%;
  }

  .button--circle .button__prefix,
  .button--circle .button__suffix,
  .button--circle .button__caret {
    display: none;
  }

  /*
   * Caret modifier
   */

  .button--caret .button__suffix {
    display: none;
  }

  .button--caret .button__caret {
    height: auto;
  }

  /*
   * Loading modifier
   */

  .button--loading {
    position: relative;
    cursor: wait;
  }

  .button--loading .button__prefix,
  .button--loading .button__label,
  .button--loading .button__suffix,
  .button--loading .button__caret {
    visibility: hidden;
  }

  .button--loading sl-spinner {
    --indicator-color: currentColor;
    position: absolute;
    font-size: 1em;
    height: 1em;
    width: 1em;
    top: calc(50% - 0.5em);
    left: calc(50% - 0.5em);
  }

  /*
   * Badges
   */

  .button ::slotted(sl-badge) {
    position: absolute;
    top: 0;
    right: 0;
    translate: 50% -50%;
    pointer-events: none;
  }

  .button--rtl ::slotted(sl-badge) {
    right: auto;
    left: 0;
    translate: -50% -50%;
  }

  /*
   * Button spacing
   */

  .button--has-label.button--small .button__label {
    padding: 0 var(--sl-spacing-small);
  }

  .button--has-label.button--medium .button__label {
    padding: 0 var(--sl-spacing-medium);
  }

  .button--has-label.button--large .button__label {
    padding: 0 var(--sl-spacing-large);
  }

  .button--has-prefix.button--small {
    padding-inline-start: var(--sl-spacing-x-small);
  }

  .button--has-prefix.button--small .button__label {
    padding-inline-start: var(--sl-spacing-x-small);
  }

  .button--has-prefix.button--medium {
    padding-inline-start: var(--sl-spacing-small);
  }

  .button--has-prefix.button--medium .button__label {
    padding-inline-start: var(--sl-spacing-small);
  }

  .button--has-prefix.button--large {
    padding-inline-start: var(--sl-spacing-small);
  }

  .button--has-prefix.button--large .button__label {
    padding-inline-start: var(--sl-spacing-small);
  }

  .button--has-suffix.button--small,
  .button--caret.button--small {
    padding-inline-end: var(--sl-spacing-x-small);
  }

  .button--has-suffix.button--small .button__label,
  .button--caret.button--small .button__label {
    padding-inline-end: var(--sl-spacing-x-small);
  }

  .button--has-suffix.button--medium,
  .button--caret.button--medium {
    padding-inline-end: var(--sl-spacing-small);
  }

  .button--has-suffix.button--medium .button__label,
  .button--caret.button--medium .button__label {
    padding-inline-end: var(--sl-spacing-small);
  }

  .button--has-suffix.button--large,
  .button--caret.button--large {
    padding-inline-end: var(--sl-spacing-small);
  }

  .button--has-suffix.button--large .button__label,
  .button--caret.button--large .button__label {
    padding-inline-end: var(--sl-spacing-small);
  }

  /*
   * Button groups support a variety of button types (e.g. buttons with tooltips, buttons as dropdown triggers, etc.).
   * This means buttons aren't always direct descendants of the button group, thus we can't target them with the
   * ::slotted selector. To work around this, the button group component does some magic to add these special classes to
   * buttons and we style them here instead.
   */

  :host([data-sl-button-group__button--first]:not([data-sl-button-group__button--last])) .button {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  :host([data-sl-button-group__button--inner]) .button {
    border-radius: 0;
  }

  :host([data-sl-button-group__button--last]:not([data-sl-button-group__button--first])) .button {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  /* All except the first */
  :host([data-sl-button-group__button]:not([data-sl-button-group__button--first])) {
    margin-inline-start: calc(-1 * var(--sl-input-border-width));
  }

  /* Add a visual separator between solid buttons */
  :host(
      [data-sl-button-group__button]:not(
          [data-sl-button-group__button--first],
          [data-sl-button-group__button--radio],
          [variant='default']
        ):not(:hover)
    )
    .button:after {
    content: '';
    position: absolute;
    top: 0;
    inset-inline-start: 0;
    bottom: 0;
    border-left: solid 1px rgb(128 128 128 / 33%);
    mix-blend-mode: multiply;
  }

  /* Bump hovered, focused, and checked buttons up so their focus ring isn't clipped */
  :host([data-sl-button-group__button--hover]) {
    z-index: 1;
  }

  /* Focus and checked are always on top */
  :host([data-sl-button-group__button--focus]),
  :host([data-sl-button-group__button][checked]) {
    z-index: 2;
  }
`;var zi=Symbol.for(""),nn=t=>{if(t?.r===zi)return t?._$litStatic$};var Lo=(t,...e)=>({_$litStatic$:e.reduce((o,r,i)=>o+(s=>{if(s._$litStatic$!==void 0)return s._$litStatic$;throw Error(`Value passed to 'literal' function must be a 'literal' result: ${s}. Use 'unsafeStatic' to pass non-literal values, but
            take care to ensure page security.`)})(r)+t[i+1],t[0]),r:zi}),Li=new Map,zo=t=>(e,...o)=>{let r=o.length,i,s,n=[],a=[],l,u=0,p=!1;for(;u<r;){for(l=e[u];u<r&&(s=o[u],(i=nn(s))!==void 0);)l+=i+e[++u],p=!0;u!==r&&a.push(s),n.push(l),u++}if(u===r&&n.push(e[r]),p){let d=n.join("$$lit$$");(e=Li.get(d))===void 0&&(n.raw=n,Li.set(d,e=n)),o=a}return t(e,...o)},Ge=zo(C),Ou=zo(hr),Pu=zo(dr);var A=class extends L{constructor(){super(...arguments),this.formControlController=new Ht(this,{assumeInteractionOn:["click"]}),this.hasSlotController=new Ne(this,"[default]","prefix","suffix"),this.localize=new J(this),this.hasFocus=!1,this.invalid=!1,this.title="",this.variant="default",this.size="medium",this.caret=!1,this.disabled=!1,this.loading=!1,this.outline=!1,this.pill=!1,this.circle=!1,this.type="button",this.name="",this.value="",this.href="",this.rel="noreferrer noopener"}get validity(){return this.isButton()?this.button.validity:ze}get validationMessage(){return this.isButton()?this.button.validationMessage:""}firstUpdated(){this.isButton()&&this.formControlController.updateValidity()}handleBlur(){this.hasFocus=!1,this.emit("sl-blur")}handleFocus(){this.hasFocus=!0,this.emit("sl-focus")}handleClick(){this.type==="submit"&&this.formControlController.submit(this),this.type==="reset"&&this.formControlController.reset(this)}handleInvalid(t){this.formControlController.setValidity(!1),this.formControlController.emitInvalidEvent(t)}isButton(){return!this.href}isLink(){return!!this.href}handleDisabledChange(){this.isButton()&&this.formControlController.setValidity(this.disabled)}click(){this.button.click()}focus(t){this.button.focus(t)}blur(){this.button.blur()}checkValidity(){return this.isButton()?this.button.checkValidity():!0}getForm(){return this.formControlController.getForm()}reportValidity(){return this.isButton()?this.button.reportValidity():!0}setCustomValidity(t){this.isButton()&&(this.button.setCustomValidity(t),this.formControlController.updateValidity())}render(){let t=this.isLink(),e=t?Lo`a`:Lo`button`;return Ge`
      <${e}
        part="base"
        class=${K({button:!0,"button--default":this.variant==="default","button--primary":this.variant==="primary","button--success":this.variant==="success","button--neutral":this.variant==="neutral","button--warning":this.variant==="warning","button--danger":this.variant==="danger","button--text":this.variant==="text","button--small":this.size==="small","button--medium":this.size==="medium","button--large":this.size==="large","button--caret":this.caret,"button--circle":this.circle,"button--disabled":this.disabled,"button--focused":this.hasFocus,"button--loading":this.loading,"button--standard":!this.outline,"button--outline":this.outline,"button--pill":this.pill,"button--rtl":this.localize.dir()==="rtl","button--has-label":this.hasSlotController.test("[default]"),"button--has-prefix":this.hasSlotController.test("prefix"),"button--has-suffix":this.hasSlotController.test("suffix")})}
        ?disabled=${k(t?void 0:this.disabled)}
        type=${k(t?void 0:this.type)}
        title=${this.title}
        name=${k(t?void 0:this.name)}
        value=${k(t?void 0:this.value)}
        href=${k(t&&!this.disabled?this.href:void 0)}
        target=${k(t?this.target:void 0)}
        download=${k(t?this.download:void 0)}
        rel=${k(t?this.rel:void 0)}
        role=${k(t?void 0:"button")}
        aria-disabled=${this.disabled?"true":"false"}
        tabindex=${this.disabled?"-1":"0"}
        @blur=${this.handleBlur}
        @focus=${this.handleFocus}
        @invalid=${this.isButton()?this.handleInvalid:null}
        @click=${this.handleClick}
      >
        <slot name="prefix" part="prefix" class="button__prefix"></slot>
        <slot part="label" class="button__label"></slot>
        <slot name="suffix" part="suffix" class="button__suffix"></slot>
        ${this.caret?Ge` <sl-icon part="caret" class="button__caret" library="system" name="caret"></sl-icon> `:""}
        ${this.loading?Ge`<sl-spinner part="spinner"></sl-spinner>`:""}
      </${e}>
    `}};A.styles=[D,Pi];A.dependencies={"sl-icon":W,"sl-spinner":Po};c([N(".button")],A.prototype,"button",2);c([B()],A.prototype,"hasFocus",2);c([B()],A.prototype,"invalid",2);c([h()],A.prototype,"title",2);c([h({reflect:!0})],A.prototype,"variant",2);c([h({reflect:!0})],A.prototype,"size",2);c([h({type:Boolean,reflect:!0})],A.prototype,"caret",2);c([h({type:Boolean,reflect:!0})],A.prototype,"disabled",2);c([h({type:Boolean,reflect:!0})],A.prototype,"loading",2);c([h({type:Boolean,reflect:!0})],A.prototype,"outline",2);c([h({type:Boolean,reflect:!0})],A.prototype,"pill",2);c([h({type:Boolean,reflect:!0})],A.prototype,"circle",2);c([h()],A.prototype,"type",2);c([h()],A.prototype,"name",2);c([h()],A.prototype,"value",2);c([h()],A.prototype,"href",2);c([h()],A.prototype,"target",2);c([h()],A.prototype,"rel",2);c([h()],A.prototype,"download",2);c([h()],A.prototype,"form",2);c([h({attribute:"formaction"})],A.prototype,"formAction",2);c([h({attribute:"formenctype"})],A.prototype,"formEnctype",2);c([h({attribute:"formmethod"})],A.prototype,"formMethod",2);c([h({attribute:"formnovalidate",type:Boolean})],A.prototype,"formNoValidate",2);c([h({attribute:"formtarget"})],A.prototype,"formTarget",2);c([j("disabled",{waitUntilFirstUpdate:!0})],A.prototype,"handleDisabledChange",1);var Ni="important",an=" !"+Ni,gt=Ft(class extends wt{constructor(t){if(super(t),t.type!==rt.ATTRIBUTE||t.name!=="style"||t.strings?.length>2)throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.")}render(t){return Object.keys(t).reduce((e,o)=>{let r=t[o];return r==null?e:e+`${o=o.includes("-")?o:o.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g,"-$&").toLowerCase()}:${r};`},"")}update(t,[e]){let{style:o}=t.element;if(this.ft===void 0)return this.ft=new Set(Object.keys(e)),this.render(e);for(let r of this.ft)e[r]==null&&(this.ft.delete(r),r.includes("-")?o.removeProperty(r):o[r]=null);for(let r in e){let i=e[r];if(i!=null){this.ft.add(r);let s=typeof i=="string"&&i.endsWith(an);r.includes("-")||s?o.setProperty(r,s?i.slice(0,-11):i,s?Ni:""):o[r]=i}}return F}});function V(t,e){ln(t)&&(t="100%");let o=cn(t),r=typeof t=="number"?t:parseFloat(t);if(t=e===360?r:Math.min(e,Math.max(0,r)),o&&(t=Math.trunc(t*e)/100),Math.abs(t-e)<1e-6)return 1;if(e===360){if(!Number.isFinite(t))return 0;t=(t<0?t%e+e:t%e)/e}else t=t%e/e;return t}function Nt(t){return Math.min(1,Math.max(0,t))}function ln(t){return typeof t=="string"&&t.includes(".")&&!/[%e]/i.test(t)&&parseFloat(t)===1}function cn(t){return typeof t=="string"&&t.indexOf("%")!==-1}function Ye(t){return t=typeof t=="string"&&t.trim().endsWith("%")?parseFloat(t)/100:parseFloat(t),(isNaN(t)||t<0||t>1)&&(t=1),t}function be(t){let e=Number(t);return e<=1?e*100:t}function at(t){return Math.round(t*1e9)/1e9}function Vi(t){return t.length===1?"0"+t:String(t)}function Ii(t,e,o){return{r:V(t,255)*255,g:V(e,255)*255,b:V(o,255)*255}}function Ho(t,e,o){t=V(t,255),e=V(e,255),o=V(o,255);let r=Math.max(t,e,o),i=Math.min(t,e,o),s=0,n,a=(r+i)/2;if(r===i)n=0,s=0;else{let l=r-i;switch(n=a>.5?l/(2-r-i):l/(r+i),r){case t:s=(e-o)/l+(e<o?6:0);break;case e:s=(o-t)/l+2;break;case o:s=(t-e)/l+4;break;default:break}s/=6}return{h:s,s:n,l:a}}function No(t,e,o){return o<0&&(o+=1),o>1&&(o-=1),o<1/6?t+(e-t)*(6*o):o<1/2?e:o<2/3?t+(e-t)*(2/3-o)*6:t}function Fi(t,e,o){let r,i,s;if(t=V(t,360),e=V(e,100),o=V(o,100),e===0)i=o,s=o,r=o;else{let n=o<.5?o*(1+e):o+e-o*e,a=2*o-n;r=No(a,n,t+1/3),i=No(a,n,t),s=No(a,n,t-1/3)}return{r:at(r*255),g:at(i*255),b:at(s*255)}}function Io(t,e,o){t=V(t,255),e=V(e,255),o=V(o,255);let r=Math.max(t,e,o),i=Math.min(t,e,o),s=0,n=r,a=r-i,l=r===0?0:a/r;if(r===i)s=0;else{switch(r){case t:s=(e-o)/a+(e<o?6:0);break;case e:s=(o-t)/a+2;break;case o:s=(t-e)/a+4;break;default:break}s/=6}return{h:s,s:l,v:n}}function Ui(t,e,o){t=V(t,360)*6,e=V(e,100),o=V(o,100);let r=Math.floor(t),i=t-r,s=o*(1-e),n=o*(1-i*e),a=o*(1-(1-i)*e),l=r%6,u=[o,n,s,s,a,o][l],p=[a,o,o,n,s,s][l],d=[s,s,a,o,o,n][l];return{r:at(u*255),g:at(p*255),b:at(d*255)}}function Di(t){return t<10?48+t:87+t}function Vt(t){let e=Math.round(t);return e>=0&&e<=255?String.fromCharCode(Di(e>>4),Di(e&15)):Vi(e.toString(16))}function un(t){return Vt(parseFloat(t)*255)}function Fo(t,e,o,r){let i=Vt(t),s=Vt(e),n=Vt(o);return r&&i.startsWith(i.charAt(1))&&s.startsWith(s.charAt(1))&&n.startsWith(n.charAt(1))?i.charAt(0)+s.charAt(0)+n.charAt(0):i+s+n}function ji(t,e,o,r,i){let s=Vt(t),n=Vt(e),a=Vt(o),l=un(r);return i&&s.startsWith(s.charAt(1))&&n.startsWith(n.charAt(1))&&a.startsWith(a.charAt(1))&&l.startsWith(l.charAt(1))?s.charAt(0)+n.charAt(0)+a.charAt(0)+l.charAt(0):s+n+a+l}function qi(t,e,o,r){let i=t/100,s=e/100,n=o/100,a=r/100,l=255*(1-i)*(1-a),u=255*(1-s)*(1-a),p=255*(1-n)*(1-a);return{r:at(l),g:at(u),b:at(p)}}function Uo(t,e,o){let r=1-t/255,i=1-e/255,s=1-o/255,n=Math.min(r,i,s);return n===1?(r=0,i=0,s=0):(r=(r-n)/(1-n)*100,i=(i-n)/(1-n)*100,s=(s-n)/(1-n)*100),n*=100,{c:Math.round(r),m:Math.round(i),y:Math.round(s),k:Math.round(n)}}function Wi(t,e,o){let[r,i,s]=Yi(Vo(t/255),Vo(e/255),Vo(o/255)),n=Math.sqrt(i*i+s*s);if(n<=4e-6)return{l:Math.min(1,r),c:0,h:0};let a=Math.atan2(s,i)*180/Math.PI;return{l:Math.min(1,r),c:n,h:a<0?a+360:a}}function Ki(t,e,o){if(t>=1)return{r:255,g:255,b:255};if(t<=0)return{r:0,g:0,b:0};let r=o*Math.PI/180,i=Math.cos(r),s=Math.sin(r),n=Math.max(0,e),a=Bo(t,n*i,n*s);return Gi(a)||(a=hn(t,n,i,s)),{r:Do(a[0])*255,g:Do(a[1])*255,b:Do(a[2])*255}}function hn(t,e,o,r){let n=Hi(Bo(t,e*o,e*r));if(Bi(t,e*o,e*r,n)<.02)return n;let a=0,l=e,u=!0;for(;l-a>1e-4;){let p=(a+l)/2,d=Bo(t,p*o,p*r);if(u&&Gi(d)){a=p;continue}n=Hi(d);let m=Bi(t,p*o,p*r,n);if(m<.02){if(.02-m<1e-4)break;u=!1,a=p}else l=p}return n}function Bi(t,e,o,r){let[i,s,n]=Yi(r[0],r[1],r[2]),a=t-i,l=e-s,u=o-n;return Math.sqrt(a*a+l*l+u*u)}function Gi(t){return t[0]>=0&&t[0]<=1&&t[1]>=0&&t[1]<=1&&t[2]>=0&&t[2]<=1}function Hi(t){return[Math.min(1,Math.max(0,t[0])),Math.min(1,Math.max(0,t[1])),Math.min(1,Math.max(0,t[2]))]}function Vo(t){return t<=.04045?t/12.92:((t+.055)/1.055)**2.4}function Do(t){return t<=.0031308?t*12.92:1.055*t**(1/2.4)-.055}function Yi(t,e,o){let r=Math.cbrt(.41222146947076305*t+.5363325372617348*e+.05144599326750221*o),i=Math.cbrt(.21190349581782522*t+.6806995506452344*e+.10739695353694056*o),s=Math.cbrt(.08830245919005643*t+.2817188391361215*e+.6299787016738222*o);return[.210454268309314*r+.7936177747023054*i-.0040720430116193*s,1.9779985324311684*r-2.42859224204858*i+.450593709617411*s,.0259040424655478*r+.7827717124575296*i-.8086757549230774*s]}function Bo(t,e,o){let r=t+.3963377773761749*e+.2158037573099136*o,i=t-.1055613458156586*e-.0638541728258133*o,s=t-.0894841775298119*e-1.2914855480194092*o,n=r*r*r,a=i*i*i,l=s*s*s;return[4.076741636075958*n-3.3077115392580616*a+.2309699031821043*l,-1.2684379732850317*n+2.6097573492876887*a-.34131937600265727*l,-.004196076138675564*n-.7034186179359363*a+1.7076146940746117*l]}function Xi(t){return{r:t>>16,g:(t&65280)>>8,b:t&255}}var ve={aliceblue:"#f0f8ff",antiquewhite:"#faebd7",aqua:"#00ffff",aquamarine:"#7fffd4",azure:"#f0ffff",beige:"#f5f5dc",bisque:"#ffe4c4",black:"#000000",blanchedalmond:"#ffebcd",blue:"#0000ff",blueviolet:"#8a2be2",brown:"#a52a2a",burlywood:"#deb887",cadetblue:"#5f9ea0",chartreuse:"#7fff00",chocolate:"#d2691e",coral:"#ff7f50",cornflowerblue:"#6495ed",cornsilk:"#fff8dc",crimson:"#dc143c",cyan:"#00ffff",darkblue:"#00008b",darkcyan:"#008b8b",darkgoldenrod:"#b8860b",darkgray:"#a9a9a9",darkgreen:"#006400",darkgrey:"#a9a9a9",darkkhaki:"#bdb76b",darkmagenta:"#8b008b",darkolivegreen:"#556b2f",darkorange:"#ff8c00",darkorchid:"#9932cc",darkred:"#8b0000",darksalmon:"#e9967a",darkseagreen:"#8fbc8f",darkslateblue:"#483d8b",darkslategray:"#2f4f4f",darkslategrey:"#2f4f4f",darkturquoise:"#00ced1",darkviolet:"#9400d3",deeppink:"#ff1493",deepskyblue:"#00bfff",dimgray:"#696969",dimgrey:"#696969",dodgerblue:"#1e90ff",firebrick:"#b22222",floralwhite:"#fffaf0",forestgreen:"#228b22",fuchsia:"#ff00ff",gainsboro:"#dcdcdc",ghostwhite:"#f8f8ff",goldenrod:"#daa520",gold:"#ffd700",gray:"#808080",green:"#008000",greenyellow:"#adff2f",grey:"#808080",honeydew:"#f0fff0",hotpink:"#ff69b4",indianred:"#cd5c5c",indigo:"#4b0082",ivory:"#fffff0",khaki:"#f0e68c",lavenderblush:"#fff0f5",lavender:"#e6e6fa",lawngreen:"#7cfc00",lemonchiffon:"#fffacd",lightblue:"#add8e6",lightcoral:"#f08080",lightcyan:"#e0ffff",lightgoldenrodyellow:"#fafad2",lightgray:"#d3d3d3",lightgreen:"#90ee90",lightgrey:"#d3d3d3",lightpink:"#ffb6c1",lightsalmon:"#ffa07a",lightseagreen:"#20b2aa",lightskyblue:"#87cefa",lightslategray:"#778899",lightslategrey:"#778899",lightsteelblue:"#b0c4de",lightyellow:"#ffffe0",lime:"#00ff00",limegreen:"#32cd32",linen:"#faf0e6",magenta:"#ff00ff",maroon:"#800000",mediumaquamarine:"#66cdaa",mediumblue:"#0000cd",mediumorchid:"#ba55d3",mediumpurple:"#9370db",mediumseagreen:"#3cb371",mediumslateblue:"#7b68ee",mediumspringgreen:"#00fa9a",mediumturquoise:"#48d1cc",mediumvioletred:"#c71585",midnightblue:"#191970",mintcream:"#f5fffa",mistyrose:"#ffe4e1",moccasin:"#ffe4b5",navajowhite:"#ffdead",navy:"#000080",oldlace:"#fdf5e6",olive:"#808000",olivedrab:"#6b8e23",orange:"#ffa500",orangered:"#ff4500",orchid:"#da70d6",palegoldenrod:"#eee8aa",palegreen:"#98fb98",paleturquoise:"#afeeee",palevioletred:"#db7093",papayawhip:"#ffefd5",peachpuff:"#ffdab9",peru:"#cd853f",pink:"#ffc0cb",plum:"#dda0dd",powderblue:"#b0e0e6",purple:"#800080",rebeccapurple:"#663399",red:"#ff0000",rosybrown:"#bc8f8f",royalblue:"#4169e1",saddlebrown:"#8b4513",salmon:"#fa8072",sandybrown:"#f4a460",seagreen:"#2e8b57",seashell:"#fff5ee",sienna:"#a0522d",silver:"#c0c0c0",skyblue:"#87ceeb",slateblue:"#6a5acd",slategray:"#708090",slategrey:"#708090",snow:"#fffafa",springgreen:"#00ff7f",steelblue:"#4682b4",tan:"#d2b48c",teal:"#008080",thistle:"#d8bfd8",tomato:"#ff6347",turquoise:"#40e0d0",violet:"#ee82ee",wheat:"#f5deb3",white:"#ffffff",whitesmoke:"#f5f5f5",yellow:"#ffff00",yellowgreen:"#9acd32"};function Wo(t){let e={r:0,g:0,b:0},o=1,r=!1,i=!1,s;if(typeof t=="string"&&(t=bn(t)),typeof t=="object"){if(U(t.r)&&U(t.g)&&U(t.b)){e=Ii(t.r,t.g,t.b),r=!0;let{r:n}=t;i=typeof n!="number"&&String(n).endsWith("%")?"prgb":"rgb"}else if(U(t.h)&&U(t.s)&&U(t.v)){let n=be(t.s),a=be(t.v);e=Ui(Ji(t.h),n,a),r=!0,i="hsv"}else if(U(t.h)&&U(t.s)&&U(t.l)){let n=be(t.s),a=be(t.l);e=Fi(Ji(t.h),n,a),r=!0,i="hsl"}else if(U(t.l)&&U(t.c)&&U(t.h)){let n=dn(t.l),a=pn(t.c),l=fn(t.h);Number.isFinite(n+a+l)&&(s={l:n,c:a,h:l},e=Ki(n,a,l),r=!0,i="oklch")}else U(t.c)&&U(t.m)&&U(t.y)&&U(t.k)&&(e=qi(t.c,t.m,t.y,t.k),r=!0,i="cmyk");Object.prototype.hasOwnProperty.call(t,"a")&&(o=t.a)}return o=Ye(o),{ok:r,format:t.format||i,r:Math.min(255,Math.max(e.r,0)),g:Math.min(255,Math.max(e.g,0)),b:Math.min(255,Math.max(e.b,0)),a:o,oklch:s}}function dn(t){return Nt(typeof t=="number"?t:Ko(t,1,!1))}function pn(t){return Math.max(0,typeof t=="number"?t:Ko(t,.4,!1))}function fn(t){let o=(typeof t=="number"?t:Ko(t,NaN,!0))%360;return o<0?o+360:Math.abs(o)}function Ko(t,e,o){let r=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/.exec(t.trim().toLowerCase());return r?Wt(Number(r[1]),r[2],e,o):NaN}function Wt(t,e,o,r){switch(e){case"":return t;case"%":return r?NaN:t/100*o;case"deg":return r?t:NaN;case"grad":return r?t*.9:NaN;case"rad":return r?t*180/Math.PI:NaN;case"turn":return r?t*360:NaN;default:return NaN}}var Go="[+-]?(?:\\d*\\.\\d+|\\d+)(?:e[+-]?\\d+)?",Xe=`${Go}%?`,Qi="deg|grad|rad|turn",Zi=`${Go}(?:%|${Qi})?`,mn=new RegExp(`^(${Go})(${Qi})$`);function Ji(t){let e=typeof t=="string"&&mn.exec(t.trim().toLowerCase());return e?Wt(Number(e[1]),e[2],NaN,!0):t}var ts="[\\s|(]+",we="[,|\\s]+",es="\\s*(?:\\)|$)",Kt=`(${Xe})`,gn=`(${Xe}|none)`;function jo(t,e=Xe){return new RegExp(`${t}${ts}(${e})${we}${Kt}${we}${Kt}(?:[,|\\s/]+${gn})?${es}`)}var ye={CSS_UNIT:new RegExp(Xe),rgb:jo("rgba?"),hsl:jo("hsla?",Zi),hsv:jo("hsva?",Zi),cmyk:new RegExp(`cmyk${ts}${Kt}${we}${Kt}${we}${Kt}${we}${Kt}${es}`)};function qo(t){return t==="none"?0:t}function bn(t){if(t=t.trim().toLowerCase(),t.length===0)return!1;if(t.startsWith("oklch"))return vn(t);let e=!1;if(ve[t])t=ve[t],e=!0;else if(t==="transparent")return{r:0,g:0,b:0,a:0,format:"name"};if(typeof t=="string"&&t.length<=9){let r=yn(t,e);if(r)return r}let o=ye.rgb.exec(t);return o?o[4]===void 0?{r:o[1],g:o[2],b:o[3]}:{r:o[1],g:o[2],b:o[3],a:qo(o[4])}:(o=ye.hsl.exec(t),o?o[4]===void 0?{h:o[1],s:o[2],l:o[3]}:{h:o[1],s:o[2],l:o[3],a:qo(o[4])}:(o=ye.hsv.exec(t),o?o[4]===void 0?{h:o[1],s:o[2],v:o[3]}:{h:o[1],s:o[2],v:o[3],a:qo(o[4])}:(o=ye.cmyk.exec(t),o?{c:o[1],m:o[2],y:o[3],k:o[4]}:!1)))}function vn(t){let e=/^oklch(?:\s*\(\s*|\s+)(?:none|([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%?))[\s,]+(?:none|([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%?))[\s,]+(?:none|([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)?)(?:(?:\s*[,/]\s*|\s+)(none|([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%?)))?\s*\)?$/.exec(t);if(!e)return!1;let o=e[1]===void 0?0:Wt(Number(e[1]),e[2],1,!1),r=e[3]===void 0?0:Wt(Number(e[3]),e[4],.4,!1),i=e[5]===void 0?0:Wt(Number(e[5]),e[6]??"",NaN,!0);if(e[7]===void 0)return{l:o,c:r,h:i};let s=e[8]===void 0?0:Wt(Number(e[8]),e[9],1,!1);return{l:o,c:r,h:i,a:s}}function yn(t,e){let o=t.startsWith("#")?1:0,r=t.length-o;if(r===6||r===8){let i=tt(t,o)*16+tt(t,o+1),s=tt(t,o+2)*16+tt(t,o+3),n=tt(t,o+4)*16+tt(t,o+5);if(r===6)return Number.isNaN(i+s+n)?void 0:{r:i,g:s,b:n,format:e?"name":"hex"};let a=tt(t,o+6)*16+tt(t,o+7);return Number.isNaN(i+s+n+a)?void 0:{r:i,g:s,b:n,a:a/255,format:e?"name":"hex8"}}if(r===3||r===4){let i=tt(t,o)*17,s=tt(t,o+1)*17,n=tt(t,o+2)*17;if(r===3)return Number.isNaN(i+s+n)?void 0:{r:i,g:s,b:n,format:e?"name":"hex"};let a=tt(t,o+3)*17;return Number.isNaN(i+s+n+a)?void 0:{r:i,g:s,b:n,a:a/255,format:e?"name":"hex8"}}}function tt(t,e){let o=t.charCodeAt(e);return o>=48&&o<=57?o-48:o>=97&&o<=102?o-87:o>=65&&o<=70?o-55:NaN}function U(t){return typeof t=="number"?!Number.isNaN(t):t===void 0?!1:ye.CSS_UNIT.test(t)}var _e=class t{constructor(e="",o={}){if(e instanceof t)return e;typeof e=="number"&&(e=Xi(e)),this.originalInput=e;let r=Wo(e);this.originalInput=e,this.r=r.r,this.g=r.g,this.b=r.b,this.a=r.a,this.roundA=Math.round(100*this.a)/100,this.format=o.format??r.format,this.gradientType=o.gradientType,this.r<1&&(this.r=Math.round(this.r)),this.g<1&&(this.g=Math.round(this.g)),this.b<1&&(this.b=Math.round(this.b)),this.isValid=r.ok}isDark(e=128){return this.getBrightness()<e}isLight(e=128){return!this.isDark(e)}getBrightness(){let e=this.toRgb();return(e.r*299+e.g*587+e.b*114)/1e3}getLuminance(){let e=this.toRgb(),o,r,i,s=e.r/255,n=e.g/255,a=e.b/255;return s<=.03928?o=s/12.92:o=Math.pow((s+.055)/1.055,2.4),n<=.03928?r=n/12.92:r=Math.pow((n+.055)/1.055,2.4),a<=.03928?i=a/12.92:i=Math.pow((a+.055)/1.055,2.4),.2126*o+.7152*r+.0722*i}getAlpha(){return this.a}setAlpha(e){return this.a=Ye(e),this.roundA=Math.round(100*this.a)/100,this}isMonochrome(){let{s:e}=this.toHsl();return e===0}toHsv(){let e=Io(this.r,this.g,this.b);return{h:e.h*360,s:e.s,v:e.v,a:this.a}}toHsvString(){let e=Io(this.r,this.g,this.b),o=Math.round(e.h*360),r=Math.round(e.s*100),i=Math.round(e.v*100);return this.a===1?`hsv(${o}, ${r}%, ${i}%)`:`hsva(${o}, ${r}%, ${i}%, ${this.roundA})`}toHsl(){let e=Ho(this.r,this.g,this.b);return{h:e.h*360,s:e.s,l:e.l,a:this.a}}toHslString(){let e=Ho(this.r,this.g,this.b),o=Math.round(e.h*360),r=Math.round(e.s*100),i=Math.round(e.l*100);return this.a===1?`hsl(${o}, ${r}%, ${i}%)`:`hsla(${o}, ${r}%, ${i}%, ${this.roundA})`}toOklch(){if(wn(this.originalInput)){let i=Wo(this.originalInput);if(i.oklch&&Yo(i.r)===this.r&&Yo(i.g)===this.g&&Yo(i.b)===this.b){let{l:s,c:n,h:a}=i.oklch;return{l:s,c:n,h:a,a:this.a}}}let{l:e,c:o,h:r}=Wi(this.r,this.g,this.b);return{l:e,c:o,h:r,a:this.a}}toOklchString(){let{l:e,c:o,h:r}=this.toOklch(),i=Math.round(e*1e5)/1e3,s=Math.round(o*1e5)/1e5,n=Math.round(r*1e3)/1e3%360,a=this.a===1?"":` / ${this.roundA}`;return`oklch(${i}% ${s} ${n}${a})`}toHex(e=!1){return Fo(this.r,this.g,this.b,e)}toHexString(e=!1){return"#"+this.toHex(e)}toHex8(e=!1){return ji(this.r,this.g,this.b,this.a,e)}toHex8String(e=!1){return"#"+this.toHex8(e)}toHexShortString(e=!1){return this.a===1?this.toHexString(e):this.toHex8String(e)}toRgb(){return{r:Math.round(this.r),g:Math.round(this.g),b:Math.round(this.b),a:this.a}}toRgbString(){let e=Math.round(this.r),o=Math.round(this.g),r=Math.round(this.b);return this.a===1?`rgb(${e}, ${o}, ${r})`:`rgba(${e}, ${o}, ${r}, ${this.roundA})`}toPercentageRgb(){let e=o=>`${Math.round(V(o,255)*100)}%`;return{r:e(this.r),g:e(this.g),b:e(this.b),a:this.a}}toRgbRatio(){return{r:this.r/255,g:this.g/255,b:this.b/255,a:this.a}}toPercentageRgbString(){let e=o=>Math.round(V(o,255)*100);return this.a===1?`rgb(${e(this.r)}%, ${e(this.g)}%, ${e(this.b)}%)`:`rgba(${e(this.r)}%, ${e(this.g)}%, ${e(this.b)}%, ${this.roundA})`}toCmyk(){return{...Uo(this.r,this.g,this.b)}}toCmykString(){let{c:e,m:o,y:r,k:i}=Uo(this.r,this.g,this.b);return`cmyk(${e}, ${o}, ${r}, ${i})`}toName(){if(this.a===0)return"transparent";if(this.a<1)return!1;let e="#"+Fo(this.r,this.g,this.b,!1),o=ve;for(let r in o)if(Object.prototype.hasOwnProperty.call(o,r)&&o[r]===e)return r;return!1}toString(e){let o=!!e;e=e??this.format;let r=!1,i=this.a<1&&this.a>=0;return!o&&i&&typeof e=="string"&&(e.startsWith("hex")||e==="name")?e==="name"&&this.a===0?this.toName():this.toRgbString():(e==="rgb"&&(r=this.toRgbString()),e==="prgb"&&(r=this.toPercentageRgbString()),(e==="hex"||e==="hex6")&&(r=this.toHexString()),e==="hex3"&&(r=this.toHexString(!0)),e==="hex4"&&(r=this.toHex8String(!0)),e==="hex8"&&(r=this.toHex8String()),e==="name"&&(r=this.toName()),e==="hsl"&&(r=this.toHslString()),e==="hsv"&&(r=this.toHsvString()),e==="oklch"&&(r=this.toOklchString()),e==="cmyk"&&(r=this.toCmykString()),r||this.toHexString())}toNumber(){return(Math.round(this.r)<<16)+(Math.round(this.g)<<8)+Math.round(this.b)}clone(){let e=Object.assign(new t,this),{originalInput:o}=this;return o&&typeof o=="object"&&(e.originalInput="l"in o&&"c"in o&&"h"in o?{...o,l:o.l,c:o.c,h:o.h}:{...o}),e}lighten(e=10){let o=this.toHsl();return o.l+=e/100,o.l=Nt(o.l),new t(o)}brighten(e=10){let o=this.toRgb();return o.r=Math.max(0,Math.min(255,o.r-Math.round(255*-(e/100)))),o.g=Math.max(0,Math.min(255,o.g-Math.round(255*-(e/100)))),o.b=Math.max(0,Math.min(255,o.b-Math.round(255*-(e/100)))),new t(o)}darken(e=10){let o=this.toHsl();return o.l-=e/100,o.l=Nt(o.l),new t(o)}tint(e=10){return this.mix("white",e)}shade(e=10){return this.mix("black",e)}desaturate(e=10){let o=this.toHsl();return o.s-=e/100,o.s=Nt(o.s),new t(o)}saturate(e=10){let o=this.toHsl();return o.s+=e/100,o.s=Nt(o.s),new t(o)}greyscale(){return this.desaturate(100)}spin(e){let o=this.toHsl(),r=(o.h+e)%360;return o.h=r<0?360+r:r,new t(o)}mix(e,o=50){let r=this.toRgb(),i=new t(e).toRgb(),s=o/100,n={r:(i.r-r.r)*s+r.r,g:(i.g-r.g)*s+r.g,b:(i.b-r.b)*s+r.b,a:(i.a-r.a)*s+r.a};return new t(n)}analogous(e=6,o=30){e=Math.ceil(e);let r=[this];if(!Number.isSafeInteger(e)||e<=1)return r;let i=this.toHsl(),s=360/o;for(i.h=(i.h-(s*e>>1)+720)%360;--e;)i.h=(i.h+s)%360,r.push(new t(i));return r}complement(){let e=this.toHsl();return e.h=(e.h+180)%360,new t(e)}monochromatic(e=6){if(e=Math.ceil(e),!Number.isSafeInteger(e)||e<=0)return[];let o=this.toHsv(),{h:r}=o,{s:i}=o,{v:s}=o,n=[],a=1/e;for(;e--;)n.push(new t({h:r,s:i,v:s})),s=(s+a)%1;return n}splitcomplement(){let e=this.toHsl(),{h:o}=e;return[this,new t({h:(o+72)%360,s:e.s,l:e.l}),new t({h:(o+216)%360,s:e.s,l:e.l})]}onBackground(e){let o=this.toRgb(),r=new t(e).toRgb(),i=o.a+r.a*(1-o.a);return new t({r:(o.r*o.a+r.r*r.a*(1-o.a))/i,g:(o.g*o.a+r.g*r.a*(1-o.a))/i,b:(o.b*o.a+r.b*r.a*(1-o.a))/i,a:i})}triad(){return this.polyad(3)}tetrad(){return this.polyad(4)}polyad(e){let o=this.toHsl(),{h:r}=o,i=[this],s=360/e;for(let n=1;n<e;n++)i.push(new t({h:(r+n*s)%360,s:o.s,l:o.l}));return i}equals(e){let o=new t(e);return this.format==="cmyk"||o.format==="cmyk"?this.toCmykString()===o.toCmykString():this.toRgbString()===o.toRgbString()}};function Yo(t){return t<1?Math.round(t):t}function wn(t){return typeof t=="string"?t.length>=11&&/^\s*oklch/i.test(t):typeof t=="object"&&"l"in t&&"c"in t&&"h"in t}var os="EyeDropper"in window,v=class extends L{constructor(){super(),this.formControlController=new Ht(this),this.isSafeValue=!1,this.localize=new J(this),this.hasFocus=!1,this.isDraggingGridHandle=!1,this.isEmpty=!1,this.inputValue="",this.hue=0,this.saturation=100,this.brightness=100,this.alpha=100,this.value="",this.defaultValue="",this.label="",this.format="hex",this.inline=!1,this.size="medium",this.noFormatToggle=!1,this.name="",this.disabled=!1,this.hoist=!1,this.opacity=!1,this.uppercase=!1,this.swatches="",this.form="",this.required=!1,this.handleFocusIn=()=>{this.hasFocus=!0,this.emit("sl-focus")},this.handleFocusOut=()=>{this.hasFocus=!1,this.emit("sl-blur")},this.addEventListener("focusin",this.handleFocusIn),this.addEventListener("focusout",this.handleFocusOut)}get validity(){return this.input.validity}get validationMessage(){return this.input.validationMessage}firstUpdated(){this.input.updateComplete.then(()=>{this.formControlController.updateValidity()})}handleCopy(){this.input.select(),document.execCommand("copy"),this.previewButton.focus(),this.previewButton.classList.add("color-picker__preview-color--copied"),this.previewButton.addEventListener("animationend",()=>{this.previewButton.classList.remove("color-picker__preview-color--copied")})}handleFormatToggle(){let t=["hex","rgb","hsl","hsv"],e=(t.indexOf(this.format)+1)%t.length;this.format=t[e],this.setColor(this.value),this.emit("sl-change"),this.emit("sl-input")}handleAlphaDrag(t){let e=this.shadowRoot.querySelector(".color-picker__slider.color-picker__alpha"),o=e.querySelector(".color-picker__slider-handle"),{width:r}=e.getBoundingClientRect(),i=this.value,s=this.value;o.focus(),t.preventDefault(),Be(e,{onMove:n=>{this.alpha=X(n/r*100,0,100),this.syncValues(),this.value!==s&&(s=this.value,this.emit("sl-input"))},onStop:()=>{this.value!==i&&(i=this.value,this.emit("sl-change"))},initialEvent:t})}handleHueDrag(t){let e=this.shadowRoot.querySelector(".color-picker__slider.color-picker__hue"),o=e.querySelector(".color-picker__slider-handle"),{width:r}=e.getBoundingClientRect(),i=this.value,s=this.value;o.focus(),t.preventDefault(),Be(e,{onMove:n=>{this.hue=X(n/r*360,0,360),this.syncValues(),this.value!==s&&(s=this.value,this.emit("sl-input"))},onStop:()=>{this.value!==i&&(i=this.value,this.emit("sl-change"))},initialEvent:t})}handleGridDrag(t){let e=this.shadowRoot.querySelector(".color-picker__grid"),o=e.querySelector(".color-picker__grid-handle"),{width:r,height:i}=e.getBoundingClientRect(),s=this.value,n=this.value;o.focus(),t.preventDefault(),this.isDraggingGridHandle=!0,Be(e,{onMove:(a,l)=>{this.saturation=X(a/r*100,0,100),this.brightness=X(100-l/i*100,0,100),this.syncValues(),this.value!==n&&(n=this.value,this.emit("sl-input"))},onStop:()=>{this.isDraggingGridHandle=!1,this.value!==s&&(s=this.value,this.emit("sl-change"))},initialEvent:t})}handleAlphaKeyDown(t){let e=t.shiftKey?10:1,o=this.value;t.key==="ArrowLeft"&&(t.preventDefault(),this.alpha=X(this.alpha-e,0,100),this.syncValues()),t.key==="ArrowRight"&&(t.preventDefault(),this.alpha=X(this.alpha+e,0,100),this.syncValues()),t.key==="Home"&&(t.preventDefault(),this.alpha=0,this.syncValues()),t.key==="End"&&(t.preventDefault(),this.alpha=100,this.syncValues()),this.value!==o&&(this.emit("sl-change"),this.emit("sl-input"))}handleHueKeyDown(t){let e=t.shiftKey?10:1,o=this.value;t.key==="ArrowLeft"&&(t.preventDefault(),this.hue=X(this.hue-e,0,360),this.syncValues()),t.key==="ArrowRight"&&(t.preventDefault(),this.hue=X(this.hue+e,0,360),this.syncValues()),t.key==="Home"&&(t.preventDefault(),this.hue=0,this.syncValues()),t.key==="End"&&(t.preventDefault(),this.hue=360,this.syncValues()),this.value!==o&&(this.emit("sl-change"),this.emit("sl-input"))}handleGridKeyDown(t){let e=t.shiftKey?10:1,o=this.value;t.key==="ArrowLeft"&&(t.preventDefault(),this.saturation=X(this.saturation-e,0,100),this.syncValues()),t.key==="ArrowRight"&&(t.preventDefault(),this.saturation=X(this.saturation+e,0,100),this.syncValues()),t.key==="ArrowUp"&&(t.preventDefault(),this.brightness=X(this.brightness+e,0,100),this.syncValues()),t.key==="ArrowDown"&&(t.preventDefault(),this.brightness=X(this.brightness-e,0,100),this.syncValues()),this.value!==o&&(this.emit("sl-change"),this.emit("sl-input"))}handleInputChange(t){let e=t.target,o=this.value;t.stopPropagation(),this.input.value?(this.setColor(e.value),e.value=this.value):this.value="",this.value!==o&&(this.emit("sl-change"),this.emit("sl-input"))}handleInputInput(t){this.formControlController.updateValidity(),t.stopPropagation()}handleInputKeyDown(t){if(t.key==="Enter"){let e=this.value;this.input.value?(this.setColor(this.input.value),this.input.value=this.value,this.value!==e&&(this.emit("sl-change"),this.emit("sl-input")),setTimeout(()=>this.input.select())):this.hue=0}}handleInputInvalid(t){this.formControlController.setValidity(!1),this.formControlController.emitInvalidEvent(t)}handleTouchMove(t){t.preventDefault()}parseColor(t){let e=new _e(t);if(!e.isValid)return null;let o=e.toHsl(),r={h:o.h,s:o.s*100,l:o.l*100,a:o.a},i=e.toRgb(),s=e.toHexString(),n=e.toHex8String(),a=e.toHsv(),l={h:a.h,s:a.s*100,v:a.v*100,a:a.a};return{hsl:{h:r.h,s:r.s,l:r.l,string:this.setLetterCase(`hsl(${Math.round(r.h)}, ${Math.round(r.s)}%, ${Math.round(r.l)}%)`)},hsla:{h:r.h,s:r.s,l:r.l,a:r.a,string:this.setLetterCase(`hsla(${Math.round(r.h)}, ${Math.round(r.s)}%, ${Math.round(r.l)}%, ${r.a.toFixed(2).toString()})`)},hsv:{h:l.h,s:l.s,v:l.v,string:this.setLetterCase(`hsv(${Math.round(l.h)}, ${Math.round(l.s)}%, ${Math.round(l.v)}%)`)},hsva:{h:l.h,s:l.s,v:l.v,a:l.a,string:this.setLetterCase(`hsva(${Math.round(l.h)}, ${Math.round(l.s)}%, ${Math.round(l.v)}%, ${l.a.toFixed(2).toString()})`)},rgb:{r:i.r,g:i.g,b:i.b,string:this.setLetterCase(`rgb(${Math.round(i.r)}, ${Math.round(i.g)}, ${Math.round(i.b)})`)},rgba:{r:i.r,g:i.g,b:i.b,a:i.a,string:this.setLetterCase(`rgba(${Math.round(i.r)}, ${Math.round(i.g)}, ${Math.round(i.b)}, ${i.a.toFixed(2).toString()})`)},hex:this.setLetterCase(s),hexa:this.setLetterCase(n)}}setColor(t){let e=this.parseColor(t);return e===null?!1:(this.hue=e.hsva.h,this.saturation=e.hsva.s,this.brightness=e.hsva.v,this.alpha=this.opacity?e.hsva.a*100:100,this.syncValues(),!0)}setLetterCase(t){return typeof t!="string"?"":this.uppercase?t.toUpperCase():t.toLowerCase()}async syncValues(){let t=this.parseColor(`hsva(${this.hue}, ${this.saturation}%, ${this.brightness}%, ${this.alpha/100})`);t!==null&&(this.format==="hsl"?this.inputValue=this.opacity?t.hsla.string:t.hsl.string:this.format==="rgb"?this.inputValue=this.opacity?t.rgba.string:t.rgb.string:this.format==="hsv"?this.inputValue=this.opacity?t.hsva.string:t.hsv.string:this.inputValue=this.opacity?t.hexa:t.hex,this.isSafeValue=!0,this.value=this.inputValue,await this.updateComplete,this.isSafeValue=!1)}handleAfterHide(){this.previewButton.classList.remove("color-picker__preview-color--copied")}handleEyeDropper(){if(!os)return;new EyeDropper().open().then(e=>{let o=this.value;this.setColor(e.sRGBHex),this.value!==o&&(this.emit("sl-change"),this.emit("sl-input"))}).catch(()=>{})}selectSwatch(t){let e=this.value;this.disabled||(this.setColor(t),this.value!==e&&(this.emit("sl-change"),this.emit("sl-input")))}getHexString(t,e,o,r=100){let i=new _e(`hsva(${t}, ${e}%, ${o}%, ${r/100})`);return i.isValid?i.toHex8String():""}stopNestedEventPropagation(t){t.stopImmediatePropagation()}handleFormatChange(){this.syncValues()}handleOpacityChange(){this.alpha=100}handleValueChange(t,e){if(this.isEmpty=!e,e||(this.hue=0,this.saturation=0,this.brightness=100,this.alpha=100),!this.isSafeValue){let o=this.parseColor(e);o!==null?(this.inputValue=this.value,this.hue=o.hsva.h,this.saturation=o.hsva.s,this.brightness=o.hsva.v,this.alpha=o.hsva.a*100,this.syncValues()):this.inputValue=t??""}}focus(t){this.inline?this.base.focus(t):this.trigger.focus(t)}blur(){var t;let e=this.inline?this.base:this.trigger;this.hasFocus&&(e.focus({preventScroll:!0}),e.blur()),(t=this.dropdown)!=null&&t.open&&this.dropdown.hide()}getFormattedValue(t="hex"){let e=this.parseColor(`hsva(${this.hue}, ${this.saturation}%, ${this.brightness}%, ${this.alpha/100})`);if(e===null)return"";switch(t){case"hex":return e.hex;case"hexa":return e.hexa;case"rgb":return e.rgb.string;case"rgba":return e.rgba.string;case"hsl":return e.hsl.string;case"hsla":return e.hsla.string;case"hsv":return e.hsv.string;case"hsva":return e.hsva.string;default:return""}}checkValidity(){return this.input.checkValidity()}getForm(){return this.formControlController.getForm()}reportValidity(){return!this.inline&&!this.validity.valid?(this.dropdown.show(),this.addEventListener("sl-after-show",()=>this.input.reportValidity(),{once:!0}),this.disabled||this.formControlController.emitInvalidEvent(),!1):this.input.reportValidity()}setCustomValidity(t){this.input.setCustomValidity(t),this.formControlController.updateValidity()}render(){let t=this.saturation,e=100-this.brightness,o=Array.isArray(this.swatches)?this.swatches:this.swatches.split(";").filter(i=>i.trim()!==""),r=C`
      <div
        part="base"
        class=${K({"color-picker":!0,"color-picker--inline":this.inline,"color-picker--disabled":this.disabled,"color-picker--focused":this.hasFocus})}
        aria-disabled=${this.disabled?"true":"false"}
        aria-labelledby="label"
        tabindex=${this.inline?"0":"-1"}
      >
        ${this.inline?C`
              <sl-visually-hidden id="label">
                <slot name="label">${this.label}</slot>
              </sl-visually-hidden>
            `:null}

        <div
          part="grid"
          class="color-picker__grid"
          style=${gt({backgroundColor:this.getHexString(this.hue,100,100)})}
          @pointerdown=${this.handleGridDrag}
          @touchmove=${this.handleTouchMove}
        >
          <span
            part="grid-handle"
            class=${K({"color-picker__grid-handle":!0,"color-picker__grid-handle--dragging":this.isDraggingGridHandle})}
            style=${gt({top:`${e}%`,left:`${t}%`,backgroundColor:this.getHexString(this.hue,this.saturation,this.brightness,this.alpha)})}
            role="application"
            aria-label="HSV"
            tabindex=${k(this.disabled?void 0:"0")}
            @keydown=${this.handleGridKeyDown}
          ></span>
        </div>

        <div class="color-picker__controls">
          <div class="color-picker__sliders">
            <div
              part="slider hue-slider"
              class="color-picker__hue color-picker__slider"
              @pointerdown=${this.handleHueDrag}
              @touchmove=${this.handleTouchMove}
            >
              <span
                part="slider-handle hue-slider-handle"
                class="color-picker__slider-handle"
                style=${gt({left:`${this.hue===0?0:100/(360/this.hue)}%`})}
                role="slider"
                aria-label="hue"
                aria-orientation="horizontal"
                aria-valuemin="0"
                aria-valuemax="360"
                aria-valuenow=${`${Math.round(this.hue)}`}
                tabindex=${k(this.disabled?void 0:"0")}
                @keydown=${this.handleHueKeyDown}
              ></span>
            </div>

            ${this.opacity?C`
                  <div
                    part="slider opacity-slider"
                    class="color-picker__alpha color-picker__slider color-picker__transparent-bg"
                    @pointerdown="${this.handleAlphaDrag}"
                    @touchmove=${this.handleTouchMove}
                  >
                    <div
                      class="color-picker__alpha-gradient"
                      style=${gt({backgroundImage:`linear-gradient(
                          to right,
                          ${this.getHexString(this.hue,this.saturation,this.brightness,0)} 0%,
                          ${this.getHexString(this.hue,this.saturation,this.brightness,100)} 100%
                        )`})}
                    ></div>
                    <span
                      part="slider-handle opacity-slider-handle"
                      class="color-picker__slider-handle"
                      style=${gt({left:`${this.alpha}%`})}
                      role="slider"
                      aria-label="alpha"
                      aria-orientation="horizontal"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow=${Math.round(this.alpha)}
                      tabindex=${k(this.disabled?void 0:"0")}
                      @keydown=${this.handleAlphaKeyDown}
                    ></span>
                  </div>
                `:""}
          </div>

          <button
            type="button"
            part="preview"
            class="color-picker__preview color-picker__transparent-bg"
            aria-label=${this.localize.term("copy")}
            style=${gt({"--preview-color":this.getHexString(this.hue,this.saturation,this.brightness,this.alpha)})}
            @click=${this.handleCopy}
          ></button>
        </div>

        <div class="color-picker__user-input" aria-live="polite">
          <sl-input
            part="input"
            type="text"
            name=${this.name}
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            value=${this.isEmpty?"":this.inputValue}
            ?required=${this.required}
            ?disabled=${this.disabled}
            aria-label=${this.localize.term("currentValue")}
            @keydown=${this.handleInputKeyDown}
            @sl-change=${this.handleInputChange}
            @sl-input=${this.handleInputInput}
            @sl-invalid=${this.handleInputInvalid}
            @sl-blur=${this.stopNestedEventPropagation}
            @sl-focus=${this.stopNestedEventPropagation}
          ></sl-input>

          <sl-button-group>
            ${this.noFormatToggle?"":C`
                  <sl-button
                    part="format-button"
                    aria-label=${this.localize.term("toggleColorFormat")}
                    exportparts="
                      base:format-button__base,
                      prefix:format-button__prefix,
                      label:format-button__label,
                      suffix:format-button__suffix,
                      caret:format-button__caret
                    "
                    @click=${this.handleFormatToggle}
                    @sl-blur=${this.stopNestedEventPropagation}
                    @sl-focus=${this.stopNestedEventPropagation}
                  >
                    ${this.setLetterCase(this.format)}
                  </sl-button>
                `}
            ${os?C`
                  <sl-button
                    part="eye-dropper-button"
                    exportparts="
                      base:eye-dropper-button__base,
                      prefix:eye-dropper-button__prefix,
                      label:eye-dropper-button__label,
                      suffix:eye-dropper-button__suffix,
                      caret:eye-dropper-button__caret
                    "
                    @click=${this.handleEyeDropper}
                    @sl-blur=${this.stopNestedEventPropagation}
                    @sl-focus=${this.stopNestedEventPropagation}
                  >
                    <sl-icon
                      library="system"
                      name="eyedropper"
                      label=${this.localize.term("selectAColorFromTheScreen")}
                    ></sl-icon>
                  </sl-button>
                `:""}
          </sl-button-group>
        </div>

        ${o.length>0?C`
              <div part="swatches" class="color-picker__swatches">
                ${o.map(i=>{let s=this.parseColor(i);return s?C`
                    <div
                      part="swatch"
                      class="color-picker__swatch color-picker__transparent-bg"
                      tabindex=${k(this.disabled?void 0:"0")}
                      role="button"
                      aria-label=${i}
                      @click=${()=>this.selectSwatch(i)}
                      @keydown=${n=>!this.disabled&&n.key==="Enter"&&this.setColor(s.hexa)}
                    >
                      <div
                        class="color-picker__swatch-color"
                        style=${gt({backgroundColor:s.hexa})}
                      ></div>
                    </div>
                  `:(console.error(`Unable to parse swatch color: "${i}"`,this),"")})}
              </div>
            `:""}
      </div>
    `;return this.inline?r:C`
      <sl-dropdown
        class="color-dropdown"
        aria-disabled=${this.disabled?"true":"false"}
        .containingElement=${this}
        ?disabled=${this.disabled}
        ?hoist=${this.hoist}
        @sl-after-hide=${this.handleAfterHide}
      >
        <button
          part="trigger"
          slot="trigger"
          class=${K({"color-dropdown__trigger":!0,"color-dropdown__trigger--disabled":this.disabled,"color-dropdown__trigger--small":this.size==="small","color-dropdown__trigger--medium":this.size==="medium","color-dropdown__trigger--large":this.size==="large","color-dropdown__trigger--empty":this.isEmpty,"color-dropdown__trigger--focused":this.hasFocus,"color-picker__transparent-bg":!0})}
          style=${gt({color:this.getHexString(this.hue,this.saturation,this.brightness,this.alpha)})}
          type="button"
        >
          <sl-visually-hidden>
            <slot name="label">${this.label}</slot>
          </sl-visually-hidden>
        </button>
        ${r}
      </sl-dropdown>
    `}};v.styles=[D,Ri];v.dependencies={"sl-button-group":qt,"sl-button":A,"sl-dropdown":I,"sl-icon":W,"sl-input":b,"sl-visually-hidden":co};c([N('[part~="base"]')],v.prototype,"base",2);c([N('[part~="input"]')],v.prototype,"input",2);c([N(".color-dropdown")],v.prototype,"dropdown",2);c([N('[part~="preview"]')],v.prototype,"previewButton",2);c([N('[part~="trigger"]')],v.prototype,"trigger",2);c([B()],v.prototype,"hasFocus",2);c([B()],v.prototype,"isDraggingGridHandle",2);c([B()],v.prototype,"isEmpty",2);c([B()],v.prototype,"inputValue",2);c([B()],v.prototype,"hue",2);c([B()],v.prototype,"saturation",2);c([B()],v.prototype,"brightness",2);c([B()],v.prototype,"alpha",2);c([h()],v.prototype,"value",2);c([Pe()],v.prototype,"defaultValue",2);c([h()],v.prototype,"label",2);c([h()],v.prototype,"format",2);c([h({type:Boolean,reflect:!0})],v.prototype,"inline",2);c([h({reflect:!0})],v.prototype,"size",2);c([h({attribute:"no-format-toggle",type:Boolean})],v.prototype,"noFormatToggle",2);c([h()],v.prototype,"name",2);c([h({type:Boolean,reflect:!0})],v.prototype,"disabled",2);c([h({type:Boolean})],v.prototype,"hoist",2);c([h({type:Boolean})],v.prototype,"opacity",2);c([h({type:Boolean})],v.prototype,"uppercase",2);c([h()],v.prototype,"swatches",2);c([h({reflect:!0})],v.prototype,"form",2);c([h({type:Boolean,reflect:!0})],v.prototype,"required",2);c([Ar({passive:!1})],v.prototype,"handleTouchMove",1);c([j("format",{waitUntilFirstUpdate:!0})],v.prototype,"handleFormatChange",1);c([j("opacity",{waitUntilFirstUpdate:!0})],v.prototype,"handleOpacityChange",1);c([j("value")],v.prototype,"handleValueChange",1);v.define("sl-color-picker");})();
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
@lit/reactive-element/decorators/custom-element.js:
@lit/reactive-element/decorators/property.js:
@lit/reactive-element/decorators/state.js:
@lit/reactive-element/decorators/event-options.js:
@lit/reactive-element/decorators/base.js:
@lit/reactive-element/decorators/query.js:
@lit/reactive-element/decorators/query-all.js:
@lit/reactive-element/decorators/query-async.js:
@lit/reactive-element/decorators/query-assigned-nodes.js:
lit-html/directive.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/decorators/query-assigned-elements.js:
  (**
   * @license
   * Copyright 2021 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directive-helpers.js:
lit-html/directives/live.js:
lit-html/static.js:
  (**
   * @license
   * Copyright 2020 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/directives/class-map.js:
lit-html/directives/if-defined.js:
lit-html/directives/style-map.js:
  (**
   * @license
   * Copyright 2018 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
