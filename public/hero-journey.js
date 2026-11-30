(()=>{const section=document.querySelector('.hero-journey'),stage=section.querySelector('.hero-stage'),container=section.querySelector('.hero-cards'),intro=section.querySelector('.hero-intro'),reveal=section.querySelector('.hero-reveal');const files=['caravan-hero','caravan-chapter-1','tasker-adventure','caravan-flood','caravan-chapter-2','tasker-quest','caravan-trader','caravan-chapter-3','caravan-villains','tasker-chores','caravan-chapter-4','caravan-chapter-5','caravan-icon','caravan-hero','tasker-rewards','caravan-chapter-1','caravan-flood','caravan-chapter-3','caravan-villains','caravan-chapter-5'];
const alphabetCards = new Map([
  [0, ['platforming', 'letter-collecting platform level']],
  [2, ['word-builder', 'Word Builder challenge']],
  [4, ['zoo', 'Alphabet Zoo matching challenge']],
]);

const cards = files.map((file, index) => {
  const feature = alphabetCards.get(index);
  const isTasker = file.startsWith('tasker-');
  const title = feature ? 'Alphabet Beach' : isTasker ? 'Super Tasker' : 'The Last Caravan';
  const card = document.createElement('a');
  card.className = 'journey-card journey-card-link';
  card.href = feature ? '/games/alphabet-beach/' : isTasker ? '/super-tasker/' : '/games/the-last-caravan/';
  card.setAttribute('aria-label', 'View details for ' + title + (feature ? ': ' + feature[1] : ''));

  const surface = document.createElement('span');
  surface.className = 'journey-card-surface';
  const image = document.createElement('img');
  image.src = '/assets/hero-cards/' + (feature ? 'alphabet-' + feature[0] : file) + '.webp';
  image.alt = '';
  image.width = 256;
  image.height = 366;
  image.decoding = 'async';

  const details = document.createElement('span');
  details.className = 'journey-card-details';
  details.textContent = 'View details';
  surface.append(image, details);
  card.append(surface);
  container.append(card);
  return card;
});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');let phase=0,queued=false, smoothProgress=0, lastFrame=0; stage.classList.add("hero-opening");function draw(now=performance.now()){queued=false;
if(matchMedia('(max-width:700px)').matches){
cards.forEach((card,i)=>{card.inert=i>=6;});
return;
}
const elapsed=lastFrame?Math.min(now-lastFrame,50):16;lastFrame=now;const rect=section.getBoundingClientRect(),w=stage.clientWidth,h=stage.clientHeight;const targetProgress=reduced.matches?1:Math.max(0,Math.min(1,-rect.top/(section.offsetHeight-h))); smoothProgress=reduced.matches?targetProgress:smoothProgress+(targetProgress-smoothProgress)*(1-Math.exp(-elapsed/220)); const progress=smoothProgress; if(Math.abs(targetProgress-progress)>.0005) update(); const rawMorph=Math.min(1,progress*1.35);const morph=rawMorph*rawMorph*(3-2*rawMorph);const radius=Math.min(w,h)*.34;const arcRadius=Math.min(w,h*1.5)*(w<680?1.1:1.05);const apex=h*(w<680?.27:.22);const sweep=w<680?105:130;cards.forEach((card,i)=>{const angle=i/cards.length*Math.PI*2;const arc=(-90-sweep/2+i*sweep/(cards.length-1)-Math.max(0,progress-.65)*sweep*.45)*Math.PI/180;let x=Math.cos(angle)*radius,y=Math.sin(angle)*radius,rot=i/cards.length*360+90,scale=1;if(phase===0&&!reduced.matches){const spots=[[-.37,-.30,-10],[-.03,-.34,-6],[.37,-.30,10],[-.42,.12,9],[.42,.12,-12],[-.27,.34,9],[.27,.34,-9]]; const spot=spots[i%spots.length]; x=spot[0]*w; y=spot[1]*h; rot=spot[2]; scale=w<680?1.2:1.8}else{const ax=Math.cos(arc)*arcRadius,ay=apex+arcRadius+Math.sin(arc)*arcRadius; x=x*(1-morph)+ax*morph;y=y*(1-morph)+ay*morph;const arcRotation=arc*180/Math.PI+90;const turn=((arcRotation-rot+540)%360)-180;rot+=turn*morph;scale=1+morph*.6}card.style.transform=`translate(${x}px,${y}px) rotate(${rot}deg) scale(${scale})`;const hiddenAtOpening=phase===0&&!reduced.matches&&i>=7;card.inert=hiddenAtOpening;card.style.opacity=hiddenAtOpening?'0':'1'});intro.style.opacity=String(1-Math.min(1,morph*2));reveal.style.opacity=String(Math.max(0,(morph-.55)/.45));reveal.style.visibility=morph>.55?'visible':'hidden'}function update(){if(!queued){queued=true;requestAnimationFrame(draw)}}function onScroll(){if(phase===0 && !reduced.matches && window.scrollY>2){phase=2;stage.classList.remove("hero-opening");stage.classList.add("hero-gathering");setTimeout(()=>stage.classList.remove("hero-gathering"),1400)}update()}addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',update);reduced.addEventListener('change',update);draw()})();
