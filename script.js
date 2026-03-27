// 1. Inisialisasi Canvas
const canvas = new fabric.Canvas('photobooth-canvas', {
    preserveObjectStacking: true // Pastikan stiker tidak tertutup background saat diklik
});

let videoEl = document.getElementById('webcam');
let videoImage;
let cropper;

// 2. Setup Webcam
navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    .then(function(stream) {
        videoEl.srcObject = stream;
        videoEl.play();
        
        // Buat objek video fabric
        videoImage = new fabric.Image(videoEl, {
            left: 0, top: 0, originX: 'left', originY: 'top',
            selectable: false, evented: false
        });
        
        canvas.add(videoImage);
        canvas.sendToBack(videoImage);

        // Render frame video terus menerus
        fabric.util.requestAnimFrame(function render() {
            canvas.renderAll();
            fabric.util.requestAnimFrame(render);
        });
    })
    .catch(function(err) {
        alert("Gagal mengakses kamera. Pastikan kamu memberikan izin akses kamera.");
        console.error(err);
    });

// 3. Fitur Filter
function applyFilter(type) {
    if(!videoImage) return;
    
    videoImage.filters = []; // Hapus filter sebelumnya
    document.getElementById('fisheye-mask').style.display = 'none';

    if (type === 'cowboy') {
        videoImage.filters.push(new fabric.Image.filters.Sepia());
        videoImage.filters.push(new fabric.Image.filters.Contrast({ contrast: 0.15 }));
    } else if (type === 'aquarium') {
        videoImage.filters.push(new fabric.Image.filters.BlendColor({
            color: '#00ffff', mode: 'tint', alpha: 0.3
        }));
    } else if (type === 'fisheye') {
        document.getElementById('fisheye-mask').style.display = 'block';
        videoImage.filters.push(new fabric.Image.filters.Lens({
            lensRadius: 200, brightness: 1
        }));
    }
    
    videoImage.applyFilters();
}

// 4. Fitur Frame (Menggunakan gambar PNG nyata)
function setFrame(number) {
    removeFrame(); // Bersihkan frame yang sedang aktif

    // Path menuju gambar frame kamu (sesuaikan dengan nama filemu)
    const frameUrl = `assets/frame-${number}.png`; 

    fabric.Image.fromURL(frameUrl, function(img) {
        img.set({
            left: 0, top: 0,
            width: 640, height: 480,
            selectable: false, // Frame tidak boleh digeser
            evented: false,    // Frame tidak menutupi klik stiker
            name: 'frameOverlay'
        });
        canvas.add(img);
        canvas.bringToFront(img); // Pastikan frame selalu di atas kamera
    }, { crossOrigin: 'anonymous' });
}

function removeFrame() {
    const objects = canvas.getObjects();
    objects.forEach((obj) => {
        if(obj.name === 'frameOverlay') {
            canvas.remove(obj);
        }
    });
}

// 5. Fitur Stiker Default (Emoji/Teks)
function addTextSticker(text) {
    const textObj = new fabric.Text(text, {
        left: canvas.width / 2, top: canvas.height / 2,
        originX: 'center', originY: 'center',
        fontSize: 70,
        transparentCorners: false,
        cornerColor: '#4f46e5',
        cornerSize: 12,
        borderColor: '#4f46e5',
        cornerStyle: 'circle'
    });
    canvas.add(textObj);
    canvas.setActiveObject(textObj);
}

// 6. Fitur Upload & Crop Stiker Custom
const uploadInput = document.getElementById('upload-sticker');
const cropModal = document.getElementById('crop-modal');
const imageToCrop = document.getElementById('image-to-crop');

uploadInput.addEventListener('change', function(e) {
    if (e.target.files && e.target.files.length > 0) {
        const reader = new FileReader();
        reader.onload = function(event) {
            imageToCrop.src = event.target.result;
            cropModal.style.display = 'flex';
            
            if (cropper) { cropper.destroy(); }
            cropper = new Cropper(imageToCrop, {
                aspectRatio: NaN, // Bebas memotong ukuran apa saja
                viewMode: 1,
                background: false
            });
        };
        reader.readAsDataURL(e.target.files[0]);
    }
});

function closeModal() {
    cropModal.style.display = 'none';
    if(cropper) cropper.destroy();
    uploadInput.value = ''; // Reset input agar bisa upload file yang sama lagi
}

function cropAndAdd() {
    if (!cropper) return;
    
    // Ambil hasil potongan
    const croppedCanvas = cropper.getCroppedCanvas();
    const croppedUrl = croppedCanvas.toDataURL("image/png");

    fabric.Image.fromURL(croppedUrl, function(img) {
        // Skalakan jika gambar terlalu besar
        if(img.width > 250) img.scaleToWidth(250);
        
        img.set({
            left: canvas.width / 2, top: canvas.height / 2,
            originX: 'center', originY: 'center',
            transparentCorners: false,
            cornerColor: '#4f46e5',
            cornerSize: 12,
            borderColor: '#4f46e5',
            cornerStyle: 'circle'
        });
        
        canvas.add(img);
        canvas.setActiveObject(img);
    });

    closeModal();
}

// 7. Fitur Update & Download Foto
function capturePhoto() {
    // 1. Hilangkan seleksi stiker agar titik kontrol biru tidak ikut terfoto
    canvas.discardActiveObject();
    canvas.renderAll();

    // 2. Jika filter fisheye aktif, kita harus menggambar gradient hitam langsung ke canvas
    // karena overlay CSS tidak akan ikut ter-download.
    const isFisheye = document.getElementById('fisheye-mask').style.display === 'block';
    if(isFisheye) {
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(
            canvas.width/2, canvas.height/2, canvas.width/4, 
            canvas.width/2, canvas.height/2, canvas.width/1.5
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,0.8)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 3. Ekspor canvas menjadi gambar Base64
    const dataURL = canvas.toDataURL({
        format: 'png',
        quality: 1
    });

    // 4. Unduh gambarnya
    const link = document.createElement('a');
    link.download = `photobooth-${new Date().getTime()}.png`;
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
