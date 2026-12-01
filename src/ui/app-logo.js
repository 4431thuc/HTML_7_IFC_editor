// Logo app: khối hộp isometric, phối màu theo logo công ty (trắng -> xanh nhạt -> xanh đậm).
// Dùng chung cho header và panel giới thiệu: <app-logo class="w-8 h-8"></app-logo>
// Mỗi bản có id gradient/clipPath riêng, tránh trùng id khi logo xuất hiện nhiều chỗ.
let logoCount = 0;

export const AppLogo = {
    name: 'AppLogo',
    data: () => ({ uid: `appLogo${++logoCount}` }),
    template: `
        <svg viewBox="0 0 32 32" aria-hidden="true">
            <defs>
                <linearGradient :id="uid + 'Top'" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#ffffff"/>
                    <stop offset="1" stop-color="#a8d3f2"/>
                </linearGradient>
                <clipPath :id="uid + 'Left'"><path d="M3.5 9.5 L16 16.5 L16 30 L3.5 23 Z"/></clipPath>
                <clipPath :id="uid + 'Right'"><path d="M16 16.5 L28.5 9.5 L28.5 23 L16 30 Z"/></clipPath>
            </defs>
            <path d="M16 2.5 L28.5 9.5 L16 16.5 L3.5 9.5 Z" :fill="'url(#' + uid + 'Top)'"/>
            <!-- Mặt trái + phải: các dải cung tròn đồng tâm ở góc dưới (16,30), đậm dần về góc -->
            <g :clip-path="'url(#' + uid + 'Left)'">
                <rect x="0" y="0" width="32" height="32" fill="#8ccbf1"/>
                <circle cx="16" cy="30" r="21" fill="#5cb0ea"/>
                <circle cx="16" cy="30" r="16" fill="#3796df"/>
                <circle cx="16" cy="30" r="11" fill="#1f7ccd"/>
                <circle cx="16" cy="30" r="6" fill="#1363b5"/>
            </g>
            <g :clip-path="'url(#' + uid + 'Right)'">
                <rect x="0" y="0" width="32" height="32" fill="#4a9be0"/>
                <circle cx="16" cy="30" r="21" fill="#2c82d2"/>
                <circle cx="16" cy="30" r="16" fill="#1a6cc0"/>
                <circle cx="16" cy="30" r="11" fill="#1159aa"/>
                <circle cx="16" cy="30" r="6" fill="#0a4690"/>
            </g>
            <path d="M3.5 9.5 L16 16.5 L28.5 9.5 M16 16.5 L16 30" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.6" stroke-linejoin="round"/>
        </svg>`
};
