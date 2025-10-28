 // --- Cấu hình và Biến Toàn Cục ---
        // Định nghĩa 4 khu vực, mỗi khu 1 chỗ đỗ: Tổng cộng 4 chỗ
        const PARKING_ZONES = {
            // Đã cập nhật colorClass sang tiếng Việt
            'A': { capacity: 1, occupied: 0, colorClass: 'vien-khu-A', colorHex: '#4f46e5' },
            'B': { capacity: 1, occupied: 0, colorClass: 'vien-khu-B', colorHex: '#0ea5e9' },
            'C': { capacity: 1, occupied: 0, colorClass: 'vien-khu-C', colorHex: '#f59e0b' },
            'D': { capacity: 1, occupied: 0, colorClass: 'vien-khu-D', colorHex: '#10b981' }
        };

        // Map: Biển Số -> { entryTime: Date, zone: string, slot: number }
        const parkedVehicles = new Map(); 
        // Vẫn giữ lại log events cho mục đích debug/tính toán phí, nhưng không hiển thị trên UI
        const logEvents = []; 

        // --- DOM Elements ---
        const plateInput = document.getElementById('plate-input');
        const capacityDisplay = document.getElementById('capacity-display');
        const progressBar = document.getElementById('progress-bar');
        const messageBox = document.getElementById('message-box');
        const zoneStatusContainer = document.getElementById('zone-status-container');
        const cameraViewContainer = document.getElementById('camera-view-container');

        // --- Helper Functions ---

        /**
         * Hiển thị thông báo lên message box
         * @param {string} message - Nội dung thông báo
         * @param {string} type - Loại: 'success', 'error', 'info'
         */
        function showMessage(message, type) {
            messageBox.textContent = message;
            messageBox.style.display = 'block';

            // Xóa các lớp cũ
            messageBox.classList.remove('thong-bao-thanh-cong', 'thong-bao-loi', 'thong-bao-thong-tin');

            // Thêm lớp mới (Đã cập nhật tên lớp sang tiếng Việt)
            if (type === 'success') {
                messageBox.classList.add('thong-bao-thanh-cong');
            } else if (type === 'error') {
                messageBox.classList.add('thong-bao-loi');
            } else { // info
                messageBox.classList.add('thong-bao-thong-tin');
            }
            
            // Tự động ẩn sau 4 giây
            setTimeout(() => {
                messageBox.style.display = 'none';
            }, 4000);
        }

        /**
         * Tìm một slot trống đầu tiên có sẵn trên tất cả các khu vực
         * @returns {{zone: string, slot: number} | null} Vị trí (khu vực và slot) hoặc null
         */
        function findEmptySlot() {
            for (const zone in PARKING_ZONES) {
                const zoneCapacity = PARKING_ZONES[zone].capacity;
                
                const occupiedSlotsInZone = new Set();
                for (const data of parkedVehicles.values()) {
                    if (data.zone === zone) {
                        occupiedSlotsInZone.add(data.slot);
                    }
                }
                
                for (let i = 1; i <= zoneCapacity; i++) {
                    if (!occupiedSlotsInZone.has(i)) {
                        return { zone: zone, slot: i }; 
                    }
                }
            }
            return null;
        }

        /**
         * Cập nhật toàn bộ giao diện thời gian thực (Dashboard & Camera)
         */
        function updateUI() {
            let totalCapacity = 0;
            let totalOccupancy = 0;

            // 1. Tính toán lại trạng thái Khu Vực
            const zoneOccupancyCounts = {};
            for (const key in PARKING_ZONES) {
                zoneOccupancyCounts[key] = 0;
                totalCapacity += PARKING_ZONES[key].capacity;
            }

            for (const data of parkedVehicles.values()) {
                if (zoneOccupancyCounts[data.zone] !== undefined) {
                    zoneOccupancyCounts[data.zone]++;
                }
            }

            // Cập nhật lại số lượng đang đỗ cho từng khu vực
            for (const zone in PARKING_ZONES) {
                PARKING_ZONES[zone].occupied = zoneOccupancyCounts[zone];
                totalOccupancy += zoneOccupancyCounts[zone];
            }


            // 2. Cập nhật Dashboard Tổng Thể
            const percentage = (totalCapacity > 0) ? (totalOccupancy / totalCapacity) * 100 : 0;
            const percentageRounded = Math.round(percentage);

            capacityDisplay.textContent = `${totalOccupancy} / ${totalCapacity}`;
            
            progressBar.style.width = `${percentageRounded}%`;
            
            // Cập nhật lớp CSS cho thanh tiến trình (Đã cập nhật tên lớp sang tiếng Việt)
            progressBar.classList.remove('tien-trinh-thap', 'tien-trinh-trung-binh', 'tien-trinh-cao');

            if (percentage >= 80) {
                progressBar.classList.add('tien-trinh-cao');
            } else if (percentage >= 50) {
                progressBar.classList.add('tien-trinh-trung-binh');
            } else {
                progressBar.classList.add('tien-trinh-thap');
            }
            
            // 3. Cập nhật Trạng thái 4 Khu Vực (Panel Trái)
            zoneStatusContainer.innerHTML = ''; 
            for (const zone in PARKING_ZONES) {
                const data = PARKING_ZONES[zone];
                const availableSlots = data.capacity - data.occupied;
                
                const card = document.createElement('div');
                // Đã cập nhật tên lớp sang tiếng Việt
                card.classList.add('the-khu-vuc', data.colorClass);
                card.innerHTML = `
                    <p class="title">Khu Vực ${zone}</p>
                    <p style="font-size: 14px; color: #555;">Đang đỗ: <span class="dang-do">${data.occupied}</span></p>
                    <p style="font-size: 14px; color: #555;">Trống: <span class="trong-cho">${availableSlots}</span> / ${data.capacity}</p>
                `;
                zoneStatusContainer.appendChild(card);
            }

            // 4. Cập nhật Quan Sát Camera Trực Tiếp (Panel Phải)
            cameraViewContainer.innerHTML = '';
            
            for (const zone in PARKING_ZONES) {
                const data = PARKING_ZONES[zone];
                const isOccupied = data.occupied > 0;
                const statusText = isOccupied ? 'ĐÃ ĐỖ' : 'TRỐNG';
                
                const indicator = isOccupied 
                    ? `<svg xmlns="http://www.w3.org/2000/svg" style="height: 20px; width: 20px; color: var(--mau-trang);" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clip-rule="evenodd" /></svg>`
                    : `<svg xmlns="http://www.w3.org/2000/svg" style="height: 20px; width: 20px; color: var(--mau-trang);" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`;
                
                // Tìm biển số xe nếu có
                let plateDisplay = '';
                if (isOccupied) {
                    for (const [plate, vehicle] of parkedVehicles.entries()) {
                        if (vehicle.zone === zone) {
                            // Đã cập nhật tên lớp sang tiếng Việt
                            plateDisplay = `<p class="hien-thi-bien-so">${plate}</p>`;
                            break;
                        }
                    }
                }

                const camCard = document.createElement('div');
                // Đã cập nhật tên lớp sang tiếng Việt
                camCard.classList.add('the-camera-feed');
                camCard.classList.add(isOccupied ? 'trang-thai-da-do' : 'trang-thai-trong');
                
                camCard.innerHTML = `
                    <div class="tieu-de-camera-feed">
                        <p style="font-size: 14px; font-weight: bold;">CAM ${zone}</p>
                        ${indicator}
                    </div>
                    <div class="hop-trang-thai">
                        <p>${statusText}</p>
                        ${plateDisplay}
                        <p style="font-size: 10px; opacity: 0.75; margin-top: 4px;">Slot ${data.capacity}</p>
                    </div>
                `;
                cameraViewContainer.appendChild(camCard);
            }
        }

        /**
         * Xử lý sự kiện Xe Vào (Entry)
         */
        function handleEntry() {
            const plate = plateInput.value.trim().toUpperCase();
            if (!plate) {
                showMessage("Vui lòng nhập biển số xe.", 'info');
                return;
            }

            if (parkedVehicles.has(plate)) {
                const data = parkedVehicles.get(plate);
                showMessage(`Lỗi: Xe ${plate} đã đỗ trong bãi tại Khu ${data.zone}, Slot ${data.slot}.`, 'error');
                return;
            }

            const slotAssignment = findEmptySlot();
            if (!slotAssignment) {
                showMessage("Lỗi: Bãi đỗ đã đầy, không thể vào.", 'error');
                return;
            }

            const { zone, slot } = slotAssignment;
            const entryTime = new Date();
            
            // Ghi nhận xe vào
            parkedVehicles.set(plate, { entryTime, zone, slot });

            // Ghi log (chỉ dùng nội bộ)
            logEvents.push({ 
                type: 'IN', 
                plate, 
                time: entryTime, 
                message: `ĐÃ VÀO - Gán vị trí: Khu ${zone}, Slot ${slot}` 
            });

            showMessage(`Thành công: Xe ${plate} đã vào bãi, đỗ tại Khu ${zone}, Slot ${slot}.`, 'success');
            plateInput.value = ''; // Xóa input
            updateUI();
        }

        /**
         * Xử lý sự kiện Xe Ra (Exit)
         */
        function handleExit() {
            const plate = plateInput.value.trim().toUpperCase();
            if (!plate) {
                showMessage("Vui lòng nhập biển số xe.", 'info');
                return;
            }

            if (!parkedVehicles.has(plate)) {
                showMessage(`Lỗi: Không tìm thấy xe ${plate} trong bãi đỗ.`, 'error');
                return;
            }

            // Ghi nhận xe ra
            const exitTime = new Date();
            const vehicleData = parkedVehicles.get(plate);
            
            parkedVehicles.delete(plate);

            // Tính thời gian đỗ (giả định 1 phút để tính phí)
            const durationMs = exitTime.getTime() - vehicleData.entryTime.getTime();
            const durationMinutes = Math.ceil(durationMs / (1000 * 60)) || 1; // Giả sử tối thiểu 1 phút
            const parkingFee = durationMinutes * 1000; // 1000 VNĐ/phút (Mô phỏng)

            // Ghi log (chỉ dùng nội bộ)
            logEvents.push({ 
                type: 'OUT', 
                plate, 
                time: exitTime, 
                message: `ĐÃ RA - Vị trí: Khu ${vehicleData.zone}. Phí: ${parkingFee.toLocaleString('vi-VN')} VNĐ` 
            });

            showMessage(`Thành công: Xe ${plate} đã rời bãi. Phí: ${parkingFee.toLocaleString('vi-VN')} VNĐ.`, 'success');
            plateInput.value = ''; // Xóa input
            updateUI();
        }

        // --- Khởi tạo Hệ thống ---
        window.onload = function() {
            // Tính tổng sức chứa ban đầu
            let totalCapacity = 0;
            for (const zone in PARKING_ZONES) {
                totalCapacity += PARKING_ZONES[zone].capacity;
            }

            // Thêm log khởi tạo (chỉ dùng nội bộ)
            logEvents.push({ 
                type: 'INFO', 
                plate: 'Hệ Thống', 
                time: new Date(), 
                message: `Nhà xe sẵn sàng hoạt động. Tổng sức chứa: ${totalCapacity} chỗ.` 
            });
            
            // Tải trạng thái ban đầu
            updateUI(); 
        };
