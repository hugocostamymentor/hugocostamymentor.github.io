/* Pudim (ursinho) e Fubá (gatinho): mascotes em SVG próprio. Reagem à emoção e ao nível. */
"use strict";
(function(){
const INK="#3A2C1E";
function hx(c){c=c.replace("#","");return[parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16)]}
function mix(a,b,t){t=Math.max(0,Math.min(1,t));const A=hx(a),B=hx(b);return"#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join("")}
/* olhos, sobrancelhas, boca, braços, cor e extras por reação */
const R={
 alegria:{olhos:k=>k<.35?"normal":"feliz",sobr:"",boca:k=>k<.4?"sorriso":"aberta",bracos:k=>k>.55?"cima":"lado",anim:"pula"},
 calma:{olhos:()=>"fechado",sobr:"",boca:()=>"suave",bracos:()=>"lado",anim:"respira"},
 gratidao:{olhos:()=>"fechado",sobr:"",boca:()=>"sorriso",bracos:()=>"peito",anim:"flutua"},
 esperanca:{olhos:()=>"cima",sobr:"",boca:()=>"sorriso",bracos:()=>"lado",anim:"flutua"},
 tristeza:{olhos:()=>"baixo",sobr:"triste",boca:()=>"triste",bracos:()=>"lado",anim:"encolhe"},
 ansiedade:{olhos:()=>"arregalado",sobr:"preoc",boca:()=>"tremida",bracos:()=>"lado",anim:"treme"},
 raiva:{olhos:()=>"normal",sobr:"bravo",boca:()=>"brava",bracos:()=>"quadril",anim:"bufa"},
 medo:{olhos:()=>"arregalado",sobr:"preoc",boca:()=>"o",bracos:()=>"rosto",anim:"esconde"},
 frustracao:{olhos:()=>"meio",sobr:"bravo",boca:()=>"reta",bracos:()=>"quadril",anim:"nega"},
 cansaco:{olhos:()=>"sono",sobr:"",boca:k=>k>=.5?"bocejo":"suave",bracos:()=>"lado",anim:"cochila"},
 solidao:{olhos:()=>"baixo",sobr:"triste",boca:()=>"triste",bracos:()=>"lado",anim:"encolhe"},
 vergonha:{olhos:()=>"lado",sobr:"preoc",boca:()=>"suave",bracos:()=>"bochecha",anim:"semjeito"},
 desespero:{olhos:()=>"baixo",sobr:"triste",boca:()=>"triste",bracos:()=>"rosto",anim:"treme"},
 neutra:{olhos:()=>"normal",sobr:"",boca:()=>"suave",bracos:()=>"lado",anim:"respira"}
};
const FALA={
 alegria:"Pudim e Fubá estão pulando de alegria.",
 calma:"Pudim e Fubá respiram devagar, tranquilos.",
 gratidao:"Pudim e Fubá estão com o coração quentinho.",
 esperanca:"Pudim e Fubá olham para cima, com estrelinhas por perto.",
 tristeza:"Pudim e Fubá se encolheram e ficam aqui com você.",
 ansiedade:"Pudim e Fubá estão tremendo e suando frio.",
 raiva:"Pudim e Fubá ficaram vermelhos e estão bufando.",
 medo:"Pudim e Fubá se encolheram de susto.",
 frustracao:"Pudim e Fubá balançam a cabeça, emburrados.",
 cansaco:"Pudim e Fubá estão quase pegando no sono.",
 solidao:"Pudim e Fubá ficaram quietinhos, olhando para baixo.",
 vergonha:"Pudim e Fubá ficaram vermelhinhos e sem jeito.",
 desespero:"Pudim e Fubá estão chorando. Pedir ajuda é um bom passo.",
 neutra:"Pudim e Fubá prestam atenção em como você está.",
 vazio:"Pudim e Fubá esperam o seu primeiro registro de hoje."
};
function params(re,k){
 // --a amplitude, --d duração, --s escala
 switch(re){
  case"alegria":return{a:8+30*k,d:1.25-.6*k,s:1};
  case"calma":return{a:2+3*k,d:4.5,s:1};
  case"gratidao":case"esperanca":return{a:4+6*k,d:3.2-k,s:1};
  case"tristeza":return{a:0,d:4-1*k,s:1-.24*k};
  case"solidao":return{a:0,d:5,s:.97-.2*k};
  case"ansiedade":return{a:1+4.5*k,d:.16-.08*k,s:1};
  case"raiva":return{a:3+9*k,d:1.2-.7*k,s:1};
  case"medo":return{a:.6+2.6*k,d:.14-.05*k,s:.95-.17*k};
  case"desespero":return{a:.6+2*k,d:.18-.05*k,s:.94-.2*k};
  case"frustracao":return{a:2+7*k,d:.9-.4*k,s:1};
  case"cansaco":return{a:0,d:3.6+1.4*k,s:.98-.08*k};
  case"vergonha":return{a:0,d:2.4-.8*k,s:1};
  default:return{a:2.5,d:4,s:1}
 }
}
function corCorpo(re,k,base){
 if(re==="raiva")return mix(base,"#DC5A40",.22+.66*k);
 if(re==="medo"||re==="desespero")return mix(base,"#D3CEC6",.25+.6*k);
 if(re==="tristeza"||re==="solidao")return mix(base,"#CFC6B8",.15+.5*k);
 if(re==="cansaco")return mix(base,"#D9D0C1",.4*k);
 if(re==="alegria")return mix(base,"#F7D58C",.35*k);
 return base}
const tr='fill="none" stroke="'+INK+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
function olho(t,x,k,cor){const Y=112;
 switch(t){
  case"feliz":return'<path d="M'+(x-9)+' '+(Y+3)+' Q'+x+' '+(Y-10)+' '+(x+9)+' '+(Y+3)+'" '+tr+'/>';
  case"fechado":return'<path d="M'+(x-8)+' '+(Y-1)+' Q'+x+' '+(Y+7)+' '+(x+8)+' '+(Y-1)+'" '+tr+'/>';
  case"arregalado":return'<circle cx="'+x+'" cy="'+Y+'" r="'+(9+3*k).toFixed(1)+'" fill="#fff" stroke="'+INK+'" stroke-width="2.5"/><circle cx="'+x+'" cy="'+(Y+1)+'" r="'+(4.6-1.6*k).toFixed(1)+'" fill="#17140F"/>';
  case"sono":{const ly=(Y-3+6*k).toFixed(1);return'<circle cx="'+x+'" cy="'+(Y+1)+'" r="6.5" fill="#17140F"/><rect x="'+(x-10)+'" y="'+(Y-11)+'" width="20" height="'+(ly-(Y-11)).toFixed(1)+'" fill="'+cor+'"/><path d="M'+(x-9)+' '+ly+' H'+(x+9)+'" '+tr+'/>'}
  case"meio":return'<circle cx="'+x+'" cy="'+(Y+2)+'" r="6.5" fill="#17140F"/><rect x="'+(x-10)+'" y="'+(Y-11)+'" width="20" height="10" fill="'+cor+'"/><path d="M'+(x-9)+' '+(Y-1)+' H'+(x+9)+'" '+tr+'/>';
  case"baixo":return'<g class="pisca"><circle cx="'+x+'" cy="'+(Y+3)+'" r="6.5" fill="#17140F"/><circle cx="'+(x+1.5)+'" cy="'+(Y+5)+'" r="1.8" fill="#fff"/></g>';
  case"cima":return'<g class="pisca"><circle cx="'+x+'" cy="'+(Y-2)+'" r="7" fill="#17140F"/><circle cx="'+(x+1)+'" cy="'+(Y-6)+'" r="2.4" fill="#fff"/></g>';
  case"lado":return'<g class="pisca"><circle cx="'+(x-4)+'" cy="'+(Y+1)+'" r="6.5" fill="#17140F"/><circle cx="'+(x-6)+'" cy="'+(Y-1)+'" r="2" fill="#fff"/></g>';
  default:return'<g class="pisca"><circle cx="'+x+'" cy="'+Y+'" r="7" fill="#17140F"/><circle cx="'+(x+2.2)+'" cy="'+(Y-2.4)+'" r="2.4" fill="#fff"/></g>'}
}
function sobr(t,k){const Y=96,a=(4+7*k).toFixed(1);
 if(t==="triste")return'<path d="M68 '+Y+' L88 '+(Y-a)+'" '+tr+'/><path d="M112 '+(Y-a)+' L132 '+Y+'" '+tr+'/>';
 if(t==="preoc")return'<path d="M68 '+(Y-2)+' Q78 '+(Y-4-a/2)+' 88 '+(Y-a)+'" '+tr+'/><path d="M112 '+(Y-a)+' Q122 '+(Y-4-a/2)+' 132 '+(Y-2)+'" '+tr+'/>';
 if(t==="bravo")return'<path d="M66 '+(Y-a)+' L90 '+(Y+3)+'" '+tr+' stroke-width="5"/><path d="M110 '+(Y+3)+' L134 '+(Y-a)+'" '+tr+' stroke-width="5"/>';
 return""}
function boca(t,k){
 switch(t){
  case"aberta":{const p=(146+12*k).toFixed(1);return'<path d="M84 132 Q100 '+p+' 116 132 Z" fill="#6B2716" stroke="'+INK+'" stroke-width="3" stroke-linejoin="round"/><path d="M92 '+(139+4*k).toFixed(1)+' Q100 '+(134+4*k).toFixed(1)+' 108 '+(139+4*k).toFixed(1)+' Q100 '+(146+8*k).toFixed(1)+' 92 '+(139+4*k).toFixed(1)+'Z" fill="#E58C7A"/>'}
  case"sorriso":return'<path d="M86 134 Q100 '+(144+4*k).toFixed(1)+' 114 134" '+tr+'/>';
  case"triste":{const d=(4+9*k).toFixed(1);return'<path d="M86 '+(140+ +d/2)+' Q100 '+(140- +d/1.4)+' 114 '+(140+ +d/2)+'" '+tr+'/>'}
  case"tremida":return'<path d="M83 140 l5.6 -4 l5.6 4 l5.6 -4 l5.6 4 l5.6 -4 l5.6 4" '+tr+' stroke-width="3.5"/>';
  case"brava":return'<rect x="85" y="132" width="30" height="'+(9+4*k).toFixed(1)+'" rx="4" fill="#fff" stroke="'+INK+'" stroke-width="3"/><path d="M95 132 v'+(9+4*k).toFixed(1)+' M105 132 v'+(9+4*k).toFixed(1)+'" stroke="'+INK+'" stroke-width="2"/>';
  case"o":return'<ellipse cx="100" cy="141" rx="'+(5+3*k).toFixed(1)+'" ry="'+(7+4*k).toFixed(1)+'" fill="#6B2716" stroke="'+INK+'" stroke-width="3"/>';
  case"reta":return'<path d="M88 141 L112 '+(138-3*k).toFixed(1)+'" '+tr+'/>';
  case"bocejo":return'<ellipse cx="100" cy="142" rx="8" ry="'+(8+5*k).toFixed(1)+'" fill="#6B2716" stroke="'+INK+'" stroke-width="3"/>';
  default:return'<path d="M90 136 Q100 142 110 136" '+tr+'/>'}
}
function bracos(t,cor){const s='fill="'+cor+'" stroke="'+INK+'" stroke-width="3"';
 const el=(x,y,rot)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="11" ry="19" transform="rotate('+rot+' '+x+' '+y+')" '+s+'/>';
 switch(t){
  case"cima":return el(38,92,-30)+el(162,92,30);
  case"peito":return el(86,150,-55)+el(114,150,55)+'<path d="M100 160 c-7 -6 -12 -10 -12 -15 a6 6 0 0 1 12 -2 a6 6 0 0 1 12 2 c0 5 -5 9 -12 15z" fill="#C4573B" stroke="'+INK+'" stroke-width="2"/>';
  case"quadril":return el(36,152,35)+el(164,152,-35);
  case"rosto":return el(58,116,15)+el(142,116,-15);
  case"bochecha":return el(66,126,10)+el(134,126,-10);
  default:return el(34,140,22)+el(166,140,-22)}
}
function estrela(x,y,r,c){return'<path class="brilho" d="M'+x+' '+(y-r)+' Q'+x+' '+y+' '+(x+r)+' '+y+' Q'+x+' '+y+' '+x+' '+(y+r)+' Q'+x+' '+y+' '+(x-r)+' '+y+' Q'+x+' '+y+' '+x+' '+(y-r)+'Z" fill="'+(c||"#E2A93B")+'"/>'}
function coracao(x,y,s){return'<path class="coracao" d="M'+x+' '+y+' c-'+(6*s)+' -'+(5*s)+' -'+(10*s)+' -'+(9*s)+' -'+(10*s)+' -'+(13*s)+' a'+(5*s)+' '+(5*s)+' 0 0 1 '+(10*s)+' -'+(2*s)+' a'+(5*s)+' '+(5*s)+' 0 0 1 '+(10*s)+' '+(2*s)+' c0 '+(4*s)+' -'+(4*s)+' '+(8*s)+' -'+(10*s)+' '+(13*s)+'z" fill="#C4573B"/>'}
function gota(x,y,c,cls){return'<path class="'+(cls||"")+'" d="M'+x+' '+y+' q-6 9 0 13 q6 -4 0 -13z" fill="'+(c||"#9FC3C9")+'" stroke="#5E7F86" stroke-width="1.2"/>'}
function extras(re,k,cor){let h="";const n=(a)=>Math.max(0,Math.round(a));
 if(re==="alegria"&&k>=.45){h+=estrela(28,46,9)+estrela(172,40,8);if(k>=.75)h+=estrela(16,104,7,"#C98B6B")+estrela(186,100,7,"#C98B6B")}
 if(re==="esperanca"){h+=estrela(166,28,7+4*k);if(k>=.5)h+=estrela(34,34,6)}
 if(re==="gratidao"){const q=1+n(3*k);const pos=[[40,70],[160,60],[26,110],[176,104]];for(let i=0;i<q;i++)h+=coracao(pos[i][0],pos[i][1],.9)}
 if((re==="tristeza"&&k>=.3)||re==="desespero"||(re==="solidao"&&k>=.7)){h+=gota(84,124,null,"lagr")+gota(116,124,null,"lagr");if(k>=.65&&re!=="solidao")h+=gota(88,130,null,"lagr")+gota(112,130,null,"lagr")}
 if((re==="tristeza"&&k>=.75)||(re==="desespero"&&k>=.5)){h+='<g class="chuva"><ellipse cx="88" cy="20" rx="20" ry="11" fill="#B8B1A6"/><ellipse cx="108" cy="16" rx="18" ry="13" fill="#B8B1A6"/><ellipse cx="122" cy="22" rx="14" ry="9" fill="#B8B1A6"/><line x1="86" y1="32" x2="84" y2="40" stroke="#8FB3BA" stroke-width="3" stroke-linecap="round"/><line x1="102" y1="32" x2="100" y2="40" stroke="#8FB3BA" stroke-width="3" stroke-linecap="round"/><line x1="118" y1="32" x2="116" y2="40" stroke="#8FB3BA" stroke-width="3" stroke-linecap="round"/></g>'}
 if((re==="ansiedade"||re==="medo")&&k>=.3){h+=gota(150,84,null,"suor");if(k>=.7)h+=gota(52,90,null,"suor")}
 if(re==="raiva"&&k>=.2){const q=1+n(2*k);let c="";const pos=[[34,58],[166,58],[22,82],[178,82],[100,34],[50,40]];for(let i=0;i<Math.min(6,q*2);i++)c+='<circle cx="'+pos[i][0]+'" cy="'+pos[i][1]+'" r="'+(6+4*k).toFixed(1)+'" fill="#EFE7DC" stroke="#B5AA98" stroke-width="1.5"/>';h+='<g class="vapor">'+c+'</g>'}
 if(re==="frustracao"&&k>=.3)h+='<path class="rabisco" d="M74 36 c6 -12 14 10 20 -2 s12 10 18 -2 s12 10 16 0 M80 44 c8 -6 14 6 22 0 s14 6 22 0" fill="none" stroke="'+INK+'" stroke-width="3" stroke-linecap="round"/>';
 if(re==="cansaco"){const q=1+n(2*k);let z="";for(let i=0;i<q;i++)z+='<text x="'+(150+i*6)+'" y="'+(52-i*4)+'" font-family="Georgia,serif" font-size="'+(14+i*5)+'" fill="'+INK+'">z</text>';h+='<g class="zz">'+z+'</g>'}
 return h}
function mascote(re,nivel,esp){
 if(!R[re])re="neutra";
 const k=Math.max(0,Math.min(1,((+nivel||5)-1)/9));
 const p=params(re,k),base=esp==="gato"?"#E9C29A":"#F2DFC2";
 const cor=corCorpo(re,k,base),barriga=mix(cor,"#FFFFFF",.5),orelhaIn="#E7B4A2";
 const r=R[re],ol=r.olhos(k),bc=r.boca(k),br=r.bracos(k);
 const st='--k:'+k.toFixed(2)+';--a:'+p.a.toFixed(2)+';--d:'+p.d.toFixed(2)+'s;--s:'+p.s.toFixed(3);
 const ln='stroke="'+INK+'" stroke-width="3"';
 let orelhas,rabo="",bigode="";
 if(esp==="gato"){
  const caida=(re==="tristeza"||re==="medo"||re==="desespero"||re==="solidao")?14*(.4+k):0;
  orelhas='<path d="M50 86 L'+(56-caida*.6)+' '+(34+caida)+' L94 60 Z" fill="'+cor+'" '+ln+' stroke-linejoin="round"/><path d="M150 86 L'+(144+caida*.6)+' '+(34+caida)+' L106 60 Z" fill="'+cor+'" '+ln+' stroke-linejoin="round"/><path d="M60 76 L'+(62-caida*.5)+' '+(48+caida)+' L84 64Z" fill="'+orelhaIn+'"/><path d="M140 76 L'+(138+caida*.5)+' '+(48+caida)+' L116 64Z" fill="'+orelhaIn+'"/>';
  rabo='<path class="rabo" d="M160 170 Q196 156 186 116" fill="none" stroke="'+INK+'" stroke-width="15" stroke-linecap="round"/><path class="rabo" d="M160 170 Q196 156 186 116" fill="none" stroke="'+cor+'" stroke-width="9" stroke-linecap="round"/>';
  bigode='<path d="M56 128 H34 M56 134 L36 140 M144 128 H166 M144 134 L164 140" stroke="'+INK+'" stroke-width="2" stroke-linecap="round"/>';
 }else{
  orelhas='<circle cx="56" cy="66" r="20" fill="'+cor+'" '+ln+'/><circle cx="144" cy="66" r="20" fill="'+cor+'" '+ln+'/><circle cx="56" cy="66" r="10" fill="'+orelhaIn+'"/><circle cx="144" cy="66" r="10" fill="'+orelhaIn+'"/>';
 }
 const bochO=re==="vergonha"?(.55+.4*k):re==="raiva"?.15:(re==="alegria"||re==="gratidao")?.6:.4;
 const bochR=re==="vergonha"?(9+5*k):9;
 const nariz=esp==="gato"?'<path d="M95 124 L105 124 L100 130Z" fill="#C4746A" stroke="'+INK+'" stroke-width="1.5" stroke-linejoin="round"/>':'<ellipse cx="100" cy="125" rx="6" ry="4.5" fill="#5E4A2E"/>';
 const nome=esp==="gato"?"Fubá":"Pudim";
 return'<svg class="mc '+(esp==="gato"?"gato":"urso")+' r-'+re+'" style="'+st+'" viewBox="0 -12 200 214" role="img" aria-label="'+nome+'"><ellipse cx="100" cy="196" rx="'+(54*p.s).toFixed(1)+'" ry="7" fill="rgba(23,20,15,.13)"/>'+
  '<g class="pulo"><g class="corpo">'+rabo+orelhas+
  '<ellipse cx="100" cy="124" rx="72" ry="68" fill="'+cor+'" '+ln+'/>'+
  '<ellipse cx="100" cy="154" rx="40" ry="28" fill="'+barriga+'"/>'+
  '<ellipse cx="74" cy="190" rx="17" ry="8" fill="'+cor+'" '+ln+'/><ellipse cx="126" cy="190" rx="17" ry="8" fill="'+cor+'" '+ln+'/>'+
  '<g class="rosto"><circle cx="64" cy="130" r="'+bochR.toFixed(1)+'" fill="#E8907C" opacity="'+bochO.toFixed(2)+'"/><circle cx="136" cy="130" r="'+bochR.toFixed(1)+'" fill="#E8907C" opacity="'+bochO.toFixed(2)+'"/>'+
  olho(ol,78,k,cor)+olho(ol,122,k,cor)+sobr(r.sobr,k)+nariz+bigode+boca(bc,k)+'</g>'+
  bracos(br,cor)+'</g></g>'+extras(re,k,cor)+'</svg>'}
function palco(re,nivel,mini){const r=R[re]?re:"neutra";return'<div class="palco r-'+r+(mini?" mini":"")+'" aria-hidden="false">'+mascote(r,nivel,"urso")+mascote(r,nivel,"gato")+'</div>'}
window.Mascote={mascote:mascote,palco:palco,fala:function(re){return FALA[re]||FALA.neutra},reacoes:Object.keys(R)};
})();
