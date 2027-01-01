import {validWebp} from './content.mjs';

export async function compressWebp(file){
 if(!file||!/^image\/(?:png|jpeg|webp|avif)$/.test(file.type)||file.size>15e6)throw Error('Chọn ảnh PNG, JPEG, WebP hoặc AVIF không quá 15 MB.');
 const bitmap=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 try{
   if(!bitmap.width||!bitmap.height)throw Error('Không đọc được ảnh.');
   const draw=canvas.getContext('2d');
   if(!draw)throw Error('Không khởi tạo được bộ nén ảnh.');
   for(const max of [1600,1280,1000,800,640,480]){
     const ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
     canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
     canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
     draw.drawImage(bitmap,0,0,canvas.width,canvas.height);
     for(const quality of [.86,.76,.64,.55]){
       const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
       if(blob?.type==='image/webp'&&blob.size<200000&&validWebp(new Uint8Array(await blob.arrayBuffer())))return blob;
     }
   }
   throw Error('Không nén được WebP dưới 200.000 bytes.');
 }finally{bitmap.close();}
}
