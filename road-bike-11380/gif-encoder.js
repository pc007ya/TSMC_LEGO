// Dependency-free opaque GIF89a assembly export.
const CLEAR=256,END=257,FIRST=258,LIMIT=4096,HASH_SIZE=8192,MASK=HASH_SIZE-1;
const palette=new Uint8Array(768);
for(let r=0;r<6;r++)for(let g=0;g<6;g++)for(let b=0;b<6;b++){
  const k=(r*36+g*6+b)*3;
  palette[k]=r*51;palette[k+1]=g*51;palette[k+2]=b*51;
}
for(let i=0;i<40;i++)palette.fill(Math.round(i*255/39),(216+i)*3,(217+i)*3);
const levels=Uint8Array.from({length:256},(_,i)=>Math.round(i/51));
function quantize(src,dst){
  for(let i=0,p=0;i<dst.length;i++,p+=4){
    let r=src[p],g=src[p+1],b=src[p+2],a=src[p+3];
    if(a!==255){r=Math.round(255+(r-255)*a/255);g=Math.round(255+(g-255)*a/255);b=Math.round(255+(b-255)*a/255);}
    const rn=levels[r],gn=levels[g],bn=levels[b];
    const dr=r-rn*51,dg=g-gn*51,db=b-bn*51;
    const gi=216+Math.round((r+g+b)*13/255),gray=palette[gi*3],gr=r-gray,gg=g-gray,gb=b-gray;
    dst[i]=gr*gr+gg*gg+gb*gb<dr*dr+dg*dg+db*db?gi:rn*36+gn*6+bn;
  }
}
// GIF codes use low bits first. The encoder dictionary runs one insertion
// ahead of the decoder, so code width expands after (not at) the boundary.
function compress(idx,dict,out){
  dict.fill(0);
  let width=9,next=FIRST,bits=0,count=0,size=0;
  function emit(code){bits|=code<<count;count+=width;while(count>=8){out[size++]=bits&255;bits>>>=8;count-=8;}}
  emit(CLEAR);
  let prefix=idx[0];
  for(let p=1;p<idx.length;p++){
    const val=idx[p],key=prefix*256+val;
    let slot=Math.imul(key,0x9e3779b1)>>>19,hit=dict[slot];
    while(hit&&(hit>>>12)!==key){slot=(slot+1)&MASK;hit=dict[slot];}
    if(hit){prefix=hit&4095;continue;}
    emit(prefix);
    if(next<LIMIT){dict[slot]=(key<<12)|next++;if(width<12&&next>(1<<width))width++;}
    else{emit(CLEAR);dict.fill(0);next=FIRST;width=9;}
    prefix=val;
  }
  emit(prefix);
  if(width<12&&next===(1<<width))width++;
  emit(END);
  if(count)out[size++]=bits&255;
  return size;
}
const validDimension=n=>Number.isInteger(n)&&n>=1&&n<=65535;
export class GifEncoder{
  constructor(width,height){
    if(!validDimension(width)||!validDimension(height)||width*height>8_388_608)throw new RangeError('Invalid GIF dimensions');
    this.width=width;this.height=height;
    this.indexed=new Uint8Array(width*height);
    this.lzw=new Uint8Array(width*height*2+32);
    this.dict=new Uint32Array(HASH_SIZE);
    this.chunks=[Uint8Array.of(71,73,70,56,57,97,width&255,width>>>8,height&255,height>>>8,247,0,0),palette,
      Uint8Array.of(33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0)];
  }
  addFrame(image,delayMs=500){
    if(this.blob)throw new Error('GIF is already finished');
    const pixels=image?.data??image;
    if(!ArrayBuffer.isView(pixels)||pixels.BYTES_PER_ELEMENT!==1||pixels.length!==this.indexed.length*4||
      (image?.width!==undefined&&image.width!==this.width)||(image?.height!==undefined&&image.height!==this.height))throw new TypeError('Expected matching RGBA frame pixels');
    if(!Number.isFinite(delayMs)||delayMs<=0)throw new RangeError('Invalid GIF delay');
    const delay=Math.max(2,Math.min(65535,Math.round(delayMs/10)));
    quantize(pixels,this.indexed);
    const size=compress(this.indexed,this.dict,this.lzw),out=new Uint8Array(20+size+Math.ceil(size/255));
    out.set([33,249,4,4,delay&255,delay>>>8,0,0,44,0,0,0,0,this.width&255,this.width>>>8,this.height&255,this.height>>>8,0,8]);
    let loc=19;
    for(let pos=0;pos<size;pos+=255){const n=Math.min(255,size-pos);out[loc++]=n;out.set(this.lzw.subarray(pos,pos+n),loc);loc+=n;}
    this.chunks.push(out);
  }
  finish(){
    if(this.blob)return this.blob;
    if(this.chunks.length<4)throw new Error('No GIF frames');
    this.blob=new Blob([...this.chunks,Uint8Array.of(59)],{type:'image/gif'});
    this.chunks=this.indexed=this.lzw=this.dict=null;
    return this.blob;
  }
}
