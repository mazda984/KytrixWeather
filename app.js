const $ = (id) => document.getElementById(id);
const weatherCodes = {
  0:['Açık','sun'],1:['Çoğunlukla açık','sunCloud'],2:['Parçalı bulutlu','sunCloud'],3:['Kapalı','cloud'],45:['Sisli','fog'],48:['Kırağılı sis','fog'],51:['Hafif çisenti','rain'],53:['Çisenti','rain'],55:['Yoğun çisenti','rain'],56:['Dondurucu çisenti','rain'],57:['Yoğun dondurucu çisenti','rain'],61:['Hafif yağmur','rain'],63:['Yağmurlu','rain'],65:['Kuvvetli yağmur','rain'],66:['Dondurucu yağmur','rain'],67:['Kuvvetli dondurucu yağmur','rain'],71:['Hafif kar','snow'],73:['Kar yağışlı','snow'],75:['Yoğun kar','snow'],77:['Kar taneleri','snow'],80:['Hafif sağanak','rain'],81:['Sağanak','rain'],82:['Kuvvetli sağanak','rain'],85:['Kar sağanağı','snow'],86:['Yoğun kar sağanağı','snow'],95:['Gök gürültülü fırtına','storm'],96:['Dolu ve fırtına','storm'],99:['Kuvvetli dolu ve fırtına','storm']
};
const weekday = new Intl.DateTimeFormat('tr-TR',{weekday:'long'});
const shortDate = new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short'});
const dateInput = new Intl.DateTimeFormat('tr-TR',{weekday:'long',day:'numeric',month:'long'});
let activeLocation = {name:'İstanbul',admin1:'İstanbul',country:'Türkiye',latitude:41.0082,longitude:28.9784};
let searchTimer;
let toastTimer;

function conditionFor(code){return weatherCodes[code] || ['Değişken','cloud'];}
function setIcon(type,isDay=true,small=false){
  if(small){
    return ({sun:'☀',sunCloud:'⛅',cloud:'☁',fog:'〰',rain:'🌧',snow:'❄',storm:'⛈'})[type] || '☁';
  }
  const sun = '<circle class="sun-disc" cx="166" cy="88" r="39"/><g class="sun-ray"><path d="M166 28v-12M166 160v-12M106 88H94m144 0h-12m-103-43-9-9m104 104-9-9m0-86 9-9m-104 104 9-9"/></g>';
  const cloud = '<g class="cloud-back"><path d="M92 166h92a26 26 0 0 0 0-52 40 40 0 0 0-77-9 31 31 0 0 0-15 61Z"/></g><path class="cloud-shadow" d="M88 178h102a24 24 0 0 0 0-48 37 37 0 0 0-70-10 29 29 0 0 0-32 58Z"/><path class="cloud-front" d="M78 174h104a25 25 0 0 0 0-50 38 38 0 0 0-73-9 30 30 0 0 0-31 59Z"/>';
  let art='';
  if(type==='sun') art=sun;
  else if(type==='sunCloud') art=sun+cloud;
  else if(type==='cloud') art=cloud;
  else if(type==='fog') art=cloud+'<g class="rain-line"><path d="M81 187h130M96 198h112"/></g>';
  else if(type==='rain') art=cloud+'<g class="rain-line"><path d="m111 185-5 12m31-12-5 12m31-12-5 12m31-12-5 12"/></g>';
  else if(type==='snow') art=cloud+'<g class="star"><circle cx="110" cy="190" r="3"/><circle cx="143" cy="194" r="3"/><circle cx="177" cy="190" r="3"/></g>';
  else if(type==='storm') art=cloud+'<path d="m146 174-17 29h17l-8 20 31-35h-19l9-14Z" fill="#f1cf81"/>';
  if(!isDay && (type==='sun'||type==='sunCloud')){
    art='<circle class="moon-disc" cx="165" cy="83" r="36"/><circle cx="181" cy="69" r="33" fill="#16334a"/>'+ (type==='sunCloud'?cloud:'<circle class="star" cx="102" cy="60" r="2"/><circle class="star" cx="215" cy="94" r="2"/>');
  }
  return '<svg class="weather-icon" viewBox="0 0 280 230" xmlns="http://www.w3.org/2000/svg">'+art+'</svg>';
}
function setText(id,value){$(id).textContent=value;}
function showError(message){const toast=$('error-toast');toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3500);}
function formatNumber(value){return Math.round(value);}
function windDescription(direction){
  const directions=['K','KD','D','GD','G','GB','B','KB'];
  return directions[Math.round(direction/45)%8]+' yönünden';
}
function updateForecast(data){
  const list=$('forecast-list');
  list.innerHTML='';
  data.daily.time.slice(0,5).forEach((date,index)=>{
    const code=data.daily.weather_code[index];
    const [label,type]=conditionFor(code);
    const today=index===0;
    const dayName=today?'Bugün':weekday.format(new Date(date+'T12:00:00'));
    const row=document.createElement('div');
    row.className='forecast-row';
    row.innerHTML='<span class="forecast-day '+(today?'today':'')+'">'+dayName+' <span style="color:#758a9a;font-weight:400">'+(today?'':shortDate.format(new Date(date+'T12:00:00')) )+'</span></span><span class="forecast-condition"><span class="mini-weather">'+setIcon(type,true,true)+'</span>'+label+'</span><span class="forecast-rain">'+(data.daily.precipitation_probability_max[index] ?? 0)+'% yağış</span><span class="forecast-temps"><span>'+formatNumber(data.daily.temperature_2m_max[index])+'°</span><span class="temp-track"></span><span class="low">'+formatNumber(data.daily.temperature_2m_min[index])+'°</span></span>';
    list.appendChild(row);
  });
}
function updateHourlyMetrics(data){
  const currentHour=new Date(data.current.time).getHours();
  let index=data.hourly.time.findIndex(t=>new Date(t).getHours()===currentHour && t.slice(0,10)===data.current.time.slice(0,10));
  if(index<0) index=0;
  const precip=data.hourly.precipitation_probability[index] ?? 0;
  const uv=data.hourly.uv_index[index] ?? data.daily.uv_index_max[0] ?? 0;
  setText('rain-chance',precip);
  setText('rain-note',precip>45?'Şemsiye iyi bir fikir':'Bugün');
  setText('uv-index',formatNumber(uv));
  const uvName=uv<3?'Düşük':uv<6?'Orta':uv<8?'Yüksek':uv<11?'Çok yüksek':'Aşırı';
  setText('uv-level','/ '+uvName);
  $('uv-meter').style.width=Math.min(100,Math.max(5,uv/11*100))+'%';
}
async function loadWeather(location){
  activeLocation=location;
  $('forecast-list').innerHTML='<div class="loading-row">Tahmin yükleniyor<span class="loading-dots">···</span></div>';
  try{
    const params=new URLSearchParams({latitude:location.latitude,longitude:location.longitude,current:'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m',hourly:'precipitation_probability,uv_index',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max',timezone:'auto',forecast_days:'6'});
    const response=await fetch('https://api.open-meteo.com/v1/forecast?'+params);
    if(!response.ok) throw new Error('Hava verisi alınamadı.');
    const data=await response.json();
    const current=data.current;
    const [condition,type]=conditionFor(current.weather_code);
    const place=[location.name,location.admin1&&location.admin1!==location.name?location.admin1:null,location.country].filter(Boolean).join(', ');
    setText('location-name',place);
    setText('temperature',formatNumber(current.temperature_2m));
    setText('condition',condition);
    setText('feels-like','Hissedilen '+formatNumber(current.apparent_temperature)+'°');
    setText('wind-speed',formatNumber(current.wind_speed_10m));
    setText('wind-direction',windDescription(current.wind_direction_10m));
    setText('humidity',current.relative_humidity_2m);
    $('humidity-meter').style.width=current.relative_humidity_2m+'%';
    setText('high-low','Yüksek '+formatNumber(data.daily.temperature_2m_max[0])+'°  ·  Düşük '+formatNumber(data.daily.temperature_2m_min[0])+'°');
    const today=new Date(current.time);
    setText('local-date',dateInput.format(today).toLocaleUpperCase('tr-TR'));
    setText('day-label',weekday.format(today));
    $('hero-art').innerHTML=setIcon(type,Boolean(current.is_day));
    updateHourlyMetrics(data);
    updateForecast(data);
    $('updated-label').textContent='CANLI HAVA DURUMU';
  }catch(error){
    $('forecast-list').innerHTML='<div class="loading-row">Tahmin şu an yüklenemedi.</div>';
    showError('Hava durumu alınamadı. Bağlantınızı kontrol edip tekrar deneyin.');
    console.error(error);
  }
}
async function searchCities(query){
  if(query.trim().length<2){$('suggestions').hidden=true;return;}
  try{
    const url='https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(query)+'&count=5&language=tr&format=json';
    const response=await fetch(url);
    const result=await response.json();
    const suggestions=$('suggestions');
    suggestions.innerHTML='';
    (result.results||[]).forEach(place=>{
      const button=document.createElement('button');
      button.type='button';button.className='suggestion';
      button.textContent=place.name;
      const detail=[place.admin1,place.country].filter(Boolean).join(', ');
      const small=document.createElement('small');small.textContent=detail;button.appendChild(small);
      button.addEventListener('click',()=>{ $('city-search').value='';suggestions.hidden=true;loadWeather(place); });
      suggestions.appendChild(button);
    });
    if(!(result.results||[]).length){const empty=document.createElement('div');empty.className='suggestion';empty.textContent='Şehir bulunamadı';suggestions.appendChild(empty);}
    suggestions.hidden=false;
  }catch{ $('suggestions').hidden=true; }
}
$('search-form').addEventListener('submit',event=>{
  event.preventDefault();
  const query=$('city-search').value.trim();
  if(query.length<2)return;
  clearTimeout(searchTimer);
  searchCities(query).then(()=>{
    const first=$('suggestions').querySelector('button');
    if(first&&$('suggestions').children.length) first.click();
  });
});
$('city-search').addEventListener('input',event=>{
  clearTimeout(searchTimer);
  const query=event.target.value;
  if(query.trim().length<2){$('suggestions').hidden=true;return;}
  searchTimer=setTimeout(()=>searchCities(query),280);
});
document.addEventListener('click',event=>{if(!event.target.closest('.search-form'))$('suggestions').hidden=true;});
$('locate-button').addEventListener('click',()=>{
  if(!navigator.geolocation){showError('Bu tarayıcı konum özelliğini desteklemiyor.');return;}
  $('locate-button').classList.add('locating');
  navigator.geolocation.getCurrentPosition(async position=>{
    const {latitude,longitude}=position.coords;
    let location={name:'Konumum',latitude,longitude};
    try{
      const response=await fetch('https://geocoding-api.open-meteo.com/v1/reverse?latitude='+latitude+'&longitude='+longitude+'&language=tr&format=json');
      const result=await response.json();
      const place=result.results?.[0];if(place)location={...location,name:place.name,admin1:place.admin1,country:place.country};
    }catch{}
    $('locate-button').classList.remove('locating');loadWeather(location);
  },()=>{$('locate-button').classList.remove('locating');showError('Konumunuza erişilemedi. Arama bölümünden şehir seçebilirsiniz.');},{timeout:10000});
});
$('local-date').textContent=dateInput.format(new Date()).toLocaleUpperCase('tr-TR');
loadWeather(activeLocation);
window.websim?.screenshotReady?.();