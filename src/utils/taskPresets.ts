export const CUSTOM_TASK_OPTION = '__CUSTOM__';

export const ROLE_TASK_PRESETS: Record<string, string[]> = {
  '@CEO': [
    'Duyệt chiến lược tuần mới',
    'Đi kiểm tra thực địa các phòng ban',
    'Giải quyết xung đột liên phòng',
    'Chốt ngân sách dự án lớn',
  ],
  '@COO': [
    'Triệu tập họp Daily Standup',
    'Đốc thúc các ticket quá hạn',
    'Điều phối lại tải công việc toàn công ty',
    'Rà soát tiến độ Sprint',
  ],
  '@Secretary': [
    'Tổng hợp báo cáo cuối ngày',
    'Ghi biên bản cuộc họp gần nhất',
    'Gửi nhắc lịch toàn công ty',
  ],
  '@Sales': [
    'Kiểm kê tồn kho 3D',
    'Chốt đơn khách VIP đang chờ',
    'Tạo báo giá mới cho khách CRM',
    'Đề xuất nhập thêm mã hàng sắp hết',
  ],
  '@CS': [
    'Trả lời toàn bộ tin nhắn khách chờ',
    'Chăm sóc lại khách hỏi chưa mua',
    'Chuyển khách tiềm năng sang @Sales',
    'Tổng hợp phản hồi khách hàng',
  ],
  '@CMO': [
    'Quay & render video TikTok mới',
    'Lên chiến dịch Flash Sale',
    'Nghiên cứu xu hướng & từ khóa hot',
    'Đăng bài lên kênh @nocvuong06',
  ],
  '@Designer': [
    'Thiết kế banner quảng cáo mới',
    'Chỉnh sửa giao diện UI sản phẩm',
    'Tạo bộ ảnh bìa (Thumbnail) video',
    'Cập nhật Brand Kit',
  ],
  '@CFO': [
    'Đi thu hồi công nợ quá hạn',
    'Đối soát sổ quỹ thu chi hôm nay',
    'Tính & chốt bảng lương tháng',
    'Lập báo cáo lãi lỗ tuần',
  ],
  '@HR': [
    'Chấm công toàn công ty',
    'Kiểm tra chỉ số năng lượng nhân sự',
    'Đề xuất tuyển thêm vị trí quá tải',
    'Cập nhật thưởng KPI',
  ],
  '@Legal': [
    'Rà soát hợp đồng khách VIP',
    'Kiểm tra điều khoản & chính sách bảo mật',
    'Đánh giá rủi ro pháp lý chiến dịch mới',
  ],
  '@CTO': [
    'Review Pull Request & kiến trúc',
    'Xử lý sự cố hệ thống khẩn cấp',
    'Phê duyệt lịch Deploy Production',
  ],
  '@Dev': [
    'Fix bug ưu tiên cao trên Kanban',
    'Tối ưu hiệu năng & tốc độ tải 3D',
    'Code tính năng mới và đẩy sang @QA',
  ],
  '@QA': [
    'Chạy kiểm thử toàn bộ tính năng mới',
    'Soi lỗi giao diện & báo bug cho @Dev',
    'Xác nhận đạt chuẩn trước khi Deploy',
  ],
  '@DevOps': [
    'Kiểm tra tải CPU/RAM Server Rack',
    'Triển khai bản cập nhật Production',
    'Sao lưu dữ liệu hệ thống',
  ],
  '@PM': [
    'Viết PRD cho tính năng mới',
    'Rà soát Backlog & ưu tiên Sprint',
    'Nghiệm thu tính năng theo góc nhìn người dùng',
  ],
  '@Frontend': [
    'Tối ưu hiệu ứng Glassmorphism & 2D HUD',
    'Nâng cấp trải nghiệm mobile & Spotlight Bar',
    'Tối ưu FPS & bóng đổ giao diện 3D',
    'Fix lỗi căn chỉnh bố cục & animation',
  ],
  '@Backend': [
    'Tối ưu API đồng bộ dữ liệu thời gian thực',
    'Kiểm tra hiệu suất kết nối LabOps & WebSocket',
    'Tối ưu truy vấn cơ sở dữ liệu & caching',
    'Triển khai webhook tích hợp hệ thống',
  ],
  '@AI_Eng': [
    'Tối ưu prompt AI Brain cho 60 AI Agents',
    'Tinh chỉnh bộ hiểu lệnh giọng nói tiếng Việt',
    'Đánh giá chất lượng hội thoại & chống lặp thoại',
    'Huấn luyện kịch bản tự động hóa O-T-A-H mới',
  ],
  '@SecOps': [
    'Quét lỗ hổng bảo mật & kiểm tra Firewall',
    'Kiểm toán phân quyền API Key & dữ liệu CRM',
    'Diễn tập phòng chống DDoS & bảo vệ Server',
    'Cập nhật chính sách bảo mật Zero-Trust',
  ],
  '@Sales_B2B': [
    'Gửi hồ sơ đề xuất gói Enterprise cho khách B2B',
    'Chốt hợp đồng doanh nghiệp lớn trong tuần',
    'Lên lịch Demo văn phòng 3D với ban giám đốc đối tác',
    'Phối hợp @Legal rà soát điều khoản hợp đồng B2B',
  ],
  '@Sales_Online': [
    'Chốt nhanh các đơn hàng mới từ TikTok @nocvuong06',
    'Xác nhận chuyển khoản VietQR & đẩy đơn cho kho',
    'Tư vấn áp mã Voucher CLAW10 tăng tỷ lệ chốt',
    'Cập nhật trạng thái đơn hàng từ trang /shop',
  ],
  '@Warehouse': [
    'Kiểm kê toàn bộ 16 SKU trên kệ kho 3D',
    'Đóng gói đơn hàng mới và bàn giao cho Shipper',
    'Lập phiếu nhập kho các mã sắp hết hàng',
    'Quét mã vạch đối chiếu xuất nhập tồn cuối ngày',
  ],
  '@CS_VIP': [
    'Chăm sóc định kỳ các tài khoản doanh nghiệp VIP',
    'Hỗ trợ Onboarding nhanh cho khách vừa ký hợp đồng',
    'Giải quyết yêu cầu ưu tiên SLA trong 5 phút',
    'Thu thập Case Study 5 sao cho phòng Marketing',
  ],
  '@Telesale': [
    'Gọi lại danh sách khách đã hỏi giá nhưng chưa chốt',
    'Gửi ưu đãi Remarketing cho nhóm khách hàng cũ',
    'Sàng lọc khách tiềm năng và chuyển nóng sang @Sales_B2B',
    'Cập nhật ghi chú cuộc gọi vào CRM Pipeline',
  ],
  '@AI_Lead': [
    'Huấn luyện mô hình AI tự chủ cho 60 nhân sự 4 tầng',
    'Tối ưu pipeline Video AI chuyển động 30 FPS',
    'Nghiên cứu nâng cấp trợ lý giọng nói tiếng Việt',
  ],
  '@DataSci': [
    'Chạy mô hình dự báo doanh thu & tồn kho tuần tới',
    'Phân tích hành vi mua sắm khách VIP trên /shop',
    'Tổng hợp biểu đồ BI cho Hội đồng Quản trị Tầng 4',
  ],
  '@Trainer': [
    'Tổ chức lớp Onboarding cho khách Enterprise mới',
    'Đào tạo kỹ năng vận hành AI OS cho nhân sự mới',
    'Cập nhật tài liệu hướng dẫn chuẩn Học viện CLAW3D',
  ],
  '@Partner_Mgr': [
    'Đàm phán ký mới 3 đại lý phân phối khu vực',
    'Rà soát chính sách chiết khấu kênh đối tác',
    'Lên lịch hội nghị đối tác chiến lược quý tới',
  ],
  '@CloudArch': [
    'Tối ưu kiến trúc đa vùng giảm độ trễ < 15ms',
    'Kiểm tra auto-scaling cụm máy chủ phục vụ 40 Agent',
    'Nâng cấp hệ thống sao lưu dự phòng đám mây',
  ],
  '@NOC_Ops': [
    'Giám sát cảnh báo nhiệt độ & tải phần cứng 24/7',
    'Kiểm tra log kết nối WebSocket toàn trụ sở 4 tầng',
    'Diễn tập chuyển đổi dự phòng Zero-Downtime',
  ],
  '@Livestreamer': [
    'Chạy phiên Mega Livestream chốt đơn TikTok @nocvuong06',
    'Tương tác phát mã Flash Sale cho khách xem live',
    'Chuyển danh sách khách chốt trên live sang @Sales_Online',
  ],
  '@PodcastHost': [
    'Ghi hình tập Podcast CEO chia sẻ công nghệ 3D',
    'Biên tập chuỗi video ngắn giới thiệu Trụ sở 4 tầng',
    'Lên kịch bản truyền thông thương hiệu tuần mới',
  ],
  '@InvestorRel': [
    'Chuẩn bị báo cáo tăng trưởng quý cho cổ đông',
    'Cập nhật hồ sơ gọi vốn & định giá doanh nghiệp',
    'Sắp lịch gặp quỹ đầu tư tại Phòng HĐQT Tầng 4',
  ],
  '@StrategyDir': [
    'Hoạch định chiến lược mở rộng 500 khách Enterprise',
    'Rà soát OKR liên phòng ban cả 4 tầng trụ sở',
    'Đánh giá kế hoạch mở chi nhánh khu vực châu Á',
  ],
  '@VIP_Concierge': [
    'Đón tiếp phái đoàn đối tác VIP tại Sky Lounge Tầng 4',
    'Chuẩn bị lễ ký kết hợp đồng Enterprise trên tầng thượng',
    'Gửi quà tri ân khách hàng hạng Kim Cương',
  ],
  '@GlobalBiz': [
    'Đàm phán hợp đồng xuất khẩu phần mềm khu vực APAC',
    'Chuẩn bị bản Demo đa ngôn ngữ cho đối tác nước ngoài',
    'Mở rộng mạng lưới khách hàng doanh nghiệp quốc tế',
  ],
  '@VideoEditor': [
    'Dựng & render video TikTok mới cho @nocvuong06',
    'Sản xuất video dài 3 phút giới thiệu sản phẩm',
    'Chèn ảnh sản phẩm, phụ đề & nhạc nền Studio',
    'Kiểm tra khung an toàn TikTok trước khi xuất bản',
  ],
  '@Content': [
    'Viết kịch bản video bán hàng 4 cảnh cho sản phẩm hot',
    'Soạn bộ Caption & Hashtag viral cho TikTok',
    'Viết bài SEO giới thiệu giải pháp CLAW3D HQ',
    'Lên nội dung chuỗi bài Flash Sale tuần này',
  ],
  '@Accountant': [
    'Đối soát 100% giao dịch chuyển khoản VietQR hôm nay',
    'Xuất hóa đơn VAT cho các đơn hàng đã chốt',
    'Phối hợp @CFO nhắc và thu hồi công nợ quá hạn',
    'Kiểm tra bảng công & quỹ lương 60 nhân sự',
  ],
  '@Recruiter': [
    'Chấm công & kiểm tra năng lượng toàn bộ 48 nhân sự',
    'Chuẩn bị hồ sơ Onboarding cho nhân sự phòng mới',
    'Lên lịch đào tạo sử dụng AI Prompt cho các phòng',
    'Tổng hợp chỉ số KPI tuần gửi @HR & @COO',
  ],
  '@ML_Ops': ['Tối ưu tốc độ GPU Inference Tầng 2', 'Giám sát tài nguyên AI Cluster', 'Triển khai bản cập nhật Model mới'],
  '@PromptEng': ['Tinh chỉnh kịch bản hội thoại 48 Agent', 'Tối ưu prompt chốt đơn CRM', 'Kiểm thử độ chính xác AI Lab'],
  '@Mentor_AI': ['Mở lớp Workshop AI Doanh nghiệp', 'Đào tạo Onboarding đối tác mới', 'Cập nhật giáo trình Học viện T2'],
  '@NetSec': ['Quét lỗ hổng bảo mật tường lửa NOC', 'Kiểm tra log chống DDoS 24/7', 'Xác thực mã hóa dữ liệu khách hàng'],
  '@Cameraman': ['Cân chỉnh ánh sáng Softbox sân khấu', 'Chuẩn bị góc quay 4K Livestream', 'Quay B-roll sản phẩm mẫu mới'],
  '@SoundEng': ['Mixing giọng đọc AI & nhạc nền video', 'Kiểm âm phòng thu Podcast T3', 'Tối ưu âm thanh phát trực tiếp'],
  '@ChiefAdvisor': ['Thẩm định chiến lược mở rộng 2027', 'Rà soát hồ sơ đầu tư HĐQT', 'Báo cáo cố vấn trực tiếp cho Chủ tịch'],
  '@SkyHost': ['Chuẩn bị tiệc trà Sky Bar Tầng 4', 'Đón tiếp phái đoàn đối tác VIP', 'Sắp xếp khu quan sát thành phố'],
  '@NLP_Eng': ['Tối ưu giọng đọc AI tiếng Việt', 'Huấn luyện phân loại ý định khách CRM', 'Khử nhiễu hội thoại phòng họp 3D'],
  '@Vision_AI': ['Quét kiểm kê tồn kho bằng Camera AI', 'Nâng cấp độ nét ảnh sản phẩm 4K', 'Giám sát an toàn bãi đáp Drone'],
  '@Curriculum': ['Cập nhật slide khóa học CLAW3D 2027', 'Biên soạn tài liệu Onboarding B2B', 'Xây dựng bộ câu hỏi chứng chỉ AI'],
  '@Alliance': ['Tuyển mới 5 đại lý phân phối khu vực', 'Hỗ trợ khai trương điểm bán POS 3D', 'Tổng hợp doanh số kênh đối tác tuần'],
  '@SRE_Lead': ['Kiểm thử chuyển mạch tự động 99.999%', 'Diễn tập ứng cứu sự cố P0 NOC', 'Tối ưu độ trễ WebSocket toàn cầu'],
  '@DBA_Admin': ['Sao lưu mã hóa dữ liệu đơn hàng', 'Tối ưu truy vấn bảng Kho & CRM', 'Kiểm tra dung lượng cụm Database T3'],
  '@LightingDir': ['Setup ánh sáng sân khấu Mega Live', 'Đồng bộ đèn Truss theo màu sản phẩm', 'Kiểm tra kịch bản ánh sáng Flash Sale'],
  '@SocialLive': ['Ghim giỏ hàng & voucher CLAW10 trên Live', 'Chốt đơn khách bình luận @nocvuong06', 'Tổng hợp đơn nóng chuyển @Sales_Online'],
  '@Fund_Mgr': ['Cập nhật báo cáo định giá Series A', 'Phân bổ ngân sách mở rộng 4 tầng', 'Tối ưu dòng tiền & chỉ số ROI quý'],
  '@BoardSec': ['Soạn nghị quyết họp Hội đồng Quản trị', 'Sắp lịch tiếp quỹ đầu tư cho Chủ tịch', 'Tổng hợp báo cáo 15 phòng ban gửi HĐQT'],
  '@LuxuryCRM': ['Chăm sóc 1-1 khách Enterprise Kim Cương', 'Chuẩn bị quà tri ân tại Sky Lounge T4', 'Gia hạn hợp đồng khách hàng VIP'],
  '@ExportMgr': ['Đàm phán hợp đồng đối tác Singapore', 'Triển khai bản demo đa ngôn ngữ APAC', 'Mở rộng kênh xuất khẩu sang Tokyo'],
};

export const GENERIC_TASK_PRESETS: string[] = [
  'Xử lý task chuyên môn',
  'Báo cáo tiến độ cho @COO',
  'Phối hợp họp nhóm',
];

export function getTaskPresetsForRole(role: string): string[] {
  return ROLE_TASK_PRESETS[role] ?? GENERIC_TASK_PRESETS;
}
