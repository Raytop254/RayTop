
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#080812">
<title>RAYTOP - Connect & Create</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#080812;color:white;font-family:Arial,sans-serif}
header{height:60px;background:#11111e;display:flex;align-items:center;justify-content:space-between;padding:0 16px;position:sticky;top:0;z-index:20}
.logo{font-size:25px;font-weight:900;color:#ff315c}
.logo span{color:white}
button{cursor:pointer;border:0;color:white;background:none;font-size:15px}
.page{display:none;padding-bottom:75px}
.page.active{display:block}
.feed{max-width:650px;margin:auto}
.video-card{height:calc(100dvh - 135px);min-height:480px;position:relative;background:#171727;overflow:hidden;margin:8px;border-radius:14px}
.video-card video{width:100%;height:100%;object-fit:cover}
.video-card img{width:100%;height:100%;object-fit:cover}
.video-info{position:absolute;bottom:18px;left:15px;right:75px;text-shadow:0 2px 5px black}
.video-info h3{margin-bottom:7px}
.video-info p{font-size:14px}
.actions{position:absolute;right:12px;bottom:65px;display:flex;flex-direction:column;gap:23px;text-align:center}
.actions button{font-size:25px}
.actions small{display:block;font-size:11px}
nav{position:fixed;bottom:0;left:0;right:0;height:65px;background:#11111e;display:flex;justify-content:space-around;align-items:center;z-index:30;border-top:1px solid #333}
nav button{font-size:12px;display:flex;flex-direction:column;gap:5px;align-items:center}
nav b{font-size:21px}
nav button.selected{color:#ff315c}
.section{padding:20px;max-width:650px;margin:auto}
input,textarea{width:100%;padding:13px;border-radius:9px;border:1px solid #343448;background:#191927;color:white;margin:8px 0}
.primary{background:#ff315c;padding:13px;border-radius:9px;width:100%;font-weight:bold;margin-top:10px}
.profile{text-align:center;padding:30px 15px}
.avatar{width:90px;height:90px;border-radius:50%;background:#ff315c;display:grid;place-items:center;font-size:35px;margin:auto}
.stats{display:flex;justify-content:center;gap:35px;margin:25px}
.stats strong{display:block;font-size:20px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}
.grid video,.grid img{width:100%;height:140px;object-fit:cover;background:#222}
.item{background:#191927;padding:15px;border-radius:10px;margin:10px 0}
.modal{display:none;position:fixed;inset:0;background:#000c;z-index:50;align-items:center;justify-content:center;padding:15px}
.modal.show{display:flex}
.modal-content{background:#171727;padding:20px;border-radius:15px;width:100%;max-width:450px;max-height:85vh;overflow:auto}
.close{float:right;font-size:24px}
.small{color:#aaa;font-size:12px}
</style>
</head>
<body>

<header>
<div class="logo">RAY<span>TOP</span></div>
<button onclick="showPage('notifications')">🔔</button>
</header>

<div id="home" class="page active">
<div class="feed" id="feed"></div>
</div>

<div id="discover" class="page">
<div class="section">
<h2>🔍 Discover</h2>
<input id="search" placeholder="Search creators or videos..." oninput="searchVideos()">
<div id="searchResults"></div>
<h3>Trending on RAYTOP</h3>
<div id="trending"></div>
</div>
</div>

<div id="upload" class="page">
<div class="section">
<h2>➕ Create on RAYTOP</h2>
<p>Upload your video and share your creativity.</p>
<input id="videoFile" type="file" accept="video/*">
<input id="caption" placeholder="Write a video caption...">
<input id="musicName" placeholder="Music or sound name">
<button class="primary" onclick="uploadVideo()">POST VIDEO</button>
<p class="small">Choose a video from your phone.</p>
</div>
</div>

<div id="inbox" class="page">
<div class="section">
<h2>💬 Messages</h2>
<div class="item">Welcome to RAYTOP messages!</div>
<div class="item">Your conversations will appear here.</div>
<input id="messageInput" placeholder="Write a message...">
<button class="primary" onclick="sendMessage()">SEND MESSAGE</button>
<div id="messages"></div>
</div>
</div>

<div id="profile" class="page">
<div class="profile">
<div class="avatar">R</div>
<h2 id="profileName">RAYTOP Creator</h2>
<p>@raytopcreator</p>
<div class="stats">
<div><strong id="postCount">0</strong>Posts</div>
<div><strong id="followerCount">0</strong>Followers</div>
<div><strong id="followingCount">0</strong>Following</div>
</div>
<input id="editName" placeholder="Change your creator name">
<button class="primary" onclick="saveProfile()">SAVE PROFILE</button>
<h3>My Videos</h3>
<div class="grid" id="myVideos"></div>
</div>
</div>

<div id="notifications" class="page">
<div class="section">
<h2>🔔 Notifications</h2>
<div id="notificationList">
<div class="item">Welcome to RAYTOP! Start creating today.</div>
</div>
</div>
</div>

<nav>
<button class="selected" onclick="showPage('home',this)"><b>⌂</b>Home</button>
<button onclick="showPage('discover',this)"><b>⌕</b>Discover</button>
<button onclick="showPage('upload',this)"><b>⊕</b>Create</button>
<button onclick="showPage('inbox',this)"><b>✉</b>Inbox</button>
<button onclick="showPage('profile',this)"><b>♙</b>Profile</button>
</nav>

<div class="modal" id="commentModal">
<div class="modal-content">
<button class="close" onclick="closeModal()">×</button>
<h3>Comments</h3>
<div id="commentList"></div>
<input id="commentInput" placeholder="Write a comment...">
<button class="primary" onclick="addComment()">POST COMMENT</button>
</div>
</div>

<script>
let videos=JSON.parse(localStorage.getItem("raytopVideos")||"[]");
let following=JSON.parse(localStorage.getItem("raytopFollowing")||"[]");
let notifications=JSON.parse(localStorage.getItem("raytopNotifications")||"[]");
let messages=JSON.parse(localStorage.getItem("raytopMessages")||"[]");
let creator=localStorage.getItem("raytopName")||"RAYTOP Creator";
let currentComment=null;

const samples=[
{id:"sample1",user:"RAYTOP Official",caption:"Welcome to RAYTOP! Connect and create.",music:"Original sound",url:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",likes:0,comments:[],sample:true},
{id:"sample2",user:"Creative World",caption:"Beautiful moments. Share your creativity!",music:"Original sound",url:"https://www.w3schools.com/html/mov_bbb.mp4",likes:0,comments:[],sample:true}
];

function save(){
localStorage.setItem("raytopVideos",JSON.stringify(videos));
localStorage.setItem("raytopFollowing",JSON.stringify(following));
localStorage.setItem("raytopNotifications",JSON.stringify(notifications));
localStorage.setItem("raytopMessages",JSON.stringify(messages));
}

function showPage(id,button){
document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
document.getElementById(id).classList.add("active");
document.querySelectorAll("nav button").forEach(b=>b.classList.remove("selected"));
if(button)button.classList.add("selected");
if(id==="profile")renderProfile();
if(id==="notifications")renderNotifications();
}

function allVideos(){return [...videos,...samples]}

function renderFeed(){
let list=allVideos();
document.getElementById("feed").innerHTML=list.map((v,i)=>`
<div class="video-card">
<video src="${v.url}" controls loop playsinline ${i===0?'autoplay muted':''}></video>
<div class="video-info">
<h3>@${escapeHTML(v.user)}</h3>
<p>${escapeHTML(v.caption)}</p>
<p>🎵 ${escapeHTML(v.music||"Original sound")}</p>
</div>
<div class="actions">
<button onclick="likeVideo('${v.id}')">❤️<small>${v.likes||0}</small></button>
<button onclick="openComments('${v.id}')">💬<small>${v.comments?.length||0}</small></button>
<button onclick="shareVideo('${v.id}')">↗<small>Share</small></button>
<button onclick="followUser('${escapeAttr(v.user)}')">➕<small>Follow</small></button>
</div>
</div>`).join("");
}

function escapeHTML(s){
return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function escapeAttr(s){return escapeHTML(s).replace(/`/g,"");}

function likeVideo(id){
let v=videos.find(x=>x.id===id)||samples.find(x=>x.id===id);
if(v){v.likes=(v.likes||0)+1;save();renderFeed();}
}

function followUser(name){
if(name===creator)return alert("You cannot follow yourself!");
if(!following.includes(name)){
following.push(name);
notifications.unshift("You followed @"+name);
save();
alert("Following @"+name);
}else alert("You already follow this creator.");
renderProfile();
}

function openComments(id){
currentComment=id;
let v=allVideos().find(x=>x.id===id);
document.getElementById("commentList").innerHTML=(v.comments||[]).map(c=>`<div class="item">${escapeHTML(c)}</div>`).join("")||"No comments yet.";
document.getElementById("commentModal").classList.add("show");
}

function closeModal(){document.getElementById("commentModal").classList.remove("show")}

function addComment(){
let input=document.getElementById("commentInput");
if(!input.value.trim())return;
let v=videos.find(x=>x.id===currentComment);
if(v){v.comments.push(input.value.trim());}
else{
let sample=samples.find(x=>x.id===currentComment);
if(sample)sample.comments.push(input.value.trim());
}
input.value="";
save();
openComments(currentComment);
renderFeed();
}

async function shareVideo(id){
let url=location.href+"#"+id;
if(navigator.share){
try{await navigator.share({title:"RAYTOP video",url});}catch(e){}
}else if(navigator.clipboard){
await navigator.clipboard.writeText(url);
alert("Video link copied!");
}else alert(url);
}

function uploadVideo(){
let file=document.getElementById("videoFile").files[0];
let caption=document.getElementById("caption").value.trim();
let music=document.getElementById("musicName").value.trim();
if(!file)return alert("Please choose a video first.");
if(file.size>50*1024*1024)return alert("Video must be below 50MB in this demo.");
let url=URL.createObjectURL(file);
videos.unshift({
id:"video"+Date.now(),
user:creator,
caption:caption||"My new RAYTOP video!",
music:music||"Original sound",
url:url,
likes:0,
comments:[],
sample:false
});
save();
document.getElementById("caption").value="";
document.getElementById("musicName").value="";
document.getElementById("videoFile").value="";
renderFeed();
showPage("home",document.querySelector("nav button"));
alert("Video posted on this device!");
}

function searchVideos(){
let q=document.getElementById("search").value.toLowerCase();
let results=allVideos().filter(v=>(v.user+" "+v.caption).toLowerCase().includes(q));
document.getElementById("searchResults").innerHTML=results.map(v=>`<div class="item">@${escapeHTML(v.user)}<p>${escapeHTML(v.caption)}</p></div>`).join("")||"No results found.";
}

function sendMessage(){
let input=document.getElementById("messageInput");
if(!input.value.trim())return;
messages.push(input.value.trim());
save();
input.value="";
renderMessages();
}
function renderMessages(){
document.getElementById("messages").innerHTML=messages.map(m=>`<div class="item">${escapeHTML(m)}</div>`).join("");
}

function saveProfile(){
let name=document.getElementById("editName").value.trim();
if(name){creator=name;localStorage.setItem("raytopName",creator);}
renderProfile();
alert("Profile updated!");
}

function renderProfile(){
document.getElementById("profileName").textContent=creator;
document.getElementById("postCount").textContent=videos.filter(v=>v.user===creator).length;
document.getElementById("followerCount").textContent=0;
document.getElementById("followingCount").textContent=following.length;
document.getElementById("myVideos").innerHTML=videos.filter(v=>v.user===creator).map(v=>`<video src="${v.url}" controls></video>`).join("");
}

function renderNotifications(){
document.getElementById("notificationList").innerHTML=notifications.map(n=>`<div class="item">🔔 ${escapeHTML(n)}</div>`).join("")||"No notifications yet.";
}

function renderTrending(){
document.getElementById("trending").innerHTML=allVideos().map(v=>`<div class="item">@${escapeHTML(v.user)}<p>${escapeHTML(v.caption)}</p></div>`).join("");
}

renderFeed();
renderProfile();
renderMessages();
renderTrending();
renderNotifications();
</script>
</body>
</html>
