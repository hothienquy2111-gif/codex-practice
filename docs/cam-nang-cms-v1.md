# Anh Minh Store — Cẩm nang CMS V1.0

## Phạm vi

Phát hành hạ tầng và giao diện từ main sau PR #208. Không seed hay tự xuất bản bài thật. UI không sửa Product Importer, Sticker, Daily Deal, Auth/PIN hay dữ liệu/tính giá sản phẩm. Lượt đọc và CTA chưa được thu thập trong V1; không hiển thị số giả.

## Luồng biên tập và AI Importer

1. Codex nghiên cứu từ nguồn có thể kiểm chứng, ghi nguồn theo từng bài, đối chiếu model và thông số; chỉ chuẩn bị ảnh minh họa nguyên bản do AI tạo rồi nén thành WebP dưới 200.000 bytes. Ảnh model thật tái sử dụng catalog; không nạp ảnh bên ngoài vào thư viện này. Không suy diễn tính năng, giá, bảo hành hoặc nguồn. Trong Admin, bộ nén ảnh riêng tự giữ tỷ lệ/alpha và không gửi ảnh gốc.
2. Tạo batch JSON có `key` là UUID (giữ nguyên khi retry cùng nội dung), `items` 1–20 bài, `media` tùy chọn. Khóa ảnh khai báo `{file, kind: "ai_illustration", alt, caption}`; `cover_id`/`og_id` có thể là tên khóa; Markdown dùng `![Alt](cms-media:KEY)`. Hồ sơ dùng các trường của `normalizeArticle`, `sources: [{label,url}]` bắt buộc; `category_proposal` là tên đề xuất. Slug để trống sẽ tự sinh. Thông tin SEO (`seo_title`, `seo_description`, `keyword`, `intent`) do người chuẩn bị hồ sơ cung cấp, không phải điểm Google.
3. `node scripts/guides/intake.mjs batch.json --check` chỉ kiểm tra. `--submit` dùng `GUIDES_CMS_URL` và credential riêng `GUIDES_INGEST_SECRET` từ kho bí mật. Ảnh cùng bytes tái sử dụng cùng ID; lô được ghi một giao dịch, retry cùng key trả lại kết quả cũ. Lô trùng slug/nội dung hoặc đổi payload cùng key bị từ chối. Đổi key khi hồ sơ thay đổi. Không đưa credential vào repo, prompt hay browser.
4. Server chỉ tự gợi ý sản phẩm đang hoạt động nếu bài có mã model khớp; liên kết bài chỉ khi trùng tiêu đề bài đang công khai. Owner kiểm tra gợi ý. Danh mục mới do AI đề xuất mặc định ẩn; Admin xét và bật ở mục Danh mục. Không dùng kết quả tương tự để tự xác lập model/tính năng.
5. Hàng chờ AI: xem trước, sửa, duyệt/từ chối từng bài hoặc duyệt tối đa 100 bài mỗi lần. Duyệt đưa bài về nháp; chỉ tác vụ xuất bản của Admin mới tạo job. Mặc định không đưa bài chưa xuất bản vào danh sách/sitemap. Revision trước lưu lại, nhân bản không giữ trạng thái công khai. Khi đã công khai, chỉ đưa vào thùng rác sau khi gỡ bài được xác minh. V1 không xóa ảnh trong thư viện, tránh xóa nhầm ảnh đang chia sẻ.

## Minh bạch hình ảnh (quy chuẩn của chủ dự án)

- Thư viện Cẩm nang chỉ dùng ảnh minh họa AI. Không dùng ảnh AI làm bằng chứng kiểm nghiệm, ảnh hàng thật hoặc ảnh sự kiện thật. Ảnh sản phẩm liên quan đi qua renderer catalog hiện hữu, không gắn nhãn AI.
- Renderer dùng chung cho trang công khai và preview tự thêm “Ảnh minh họa được tạo bằng AI.” dưới ảnh bìa, thumbnail và ảnh nội dung Markdown; giữ chú thích tùy chỉnh và escape HTML. Không thêm nhãn AI cho nội dung bài viết kiến thức thông thường. Bài có khả năng gây nhầm lẫn về sự kiện, nhân vật hoặc nguồn gốc nội dung phải được xử lý phù hợp trước khi xuất bản.
- Đây là quy chuẩn hiển thị và biên tập, không phải chứng nhận nguồn gốc tự động hoặc kết luận tuân thủ pháp lý. Không nạp ảnh thật vào thư viện AI.
- Importer tự tối ưu PNG/JPEG/AVIF hoặc WebP vượt giới hạn bằng cùng bộ nén Chromium như Admin. Chỉ nạp WebP đã đạt; nếu cần đổi định dạng, dùng Playwright cài sẵn hoặc `GUIDES_PLAYWRIGHT_MODULE`/`GUIDES_BROWSER_EXECUTABLE` trỏ đến runtime tin cậy. Quá trình nén chặn request mạng. Không cài dependency lúc deploy.

## Lớp bảo vệ và dữ liệu

- Migration `202701020001_guides_cms.sql` tạo schema độc lập `am_guides`, RPC `am_guides_cms`, bucket WebP private `guide-assets-private`. Không bổ sung quyền lên bảng cũ. Anon và authenticated không truy cập trực tiếp bảng CMS/RPC; storefront đọc riêng HTML/JSON đã build.
- Edge `guides-cms`: Admin dùng JWT thật, kiểm tra role và trạng thái PIN server-side giống Admin hiện tại. Importer chỉ upload/submit; worker chỉ snapshot, tải ảnh, ghi dấu build và xác minh. Mỗi nhóm dùng credential riêng, không bao giờ dùng service-role từ trình duyệt. Nếu hết quyền, thiếu secret hoặc origin không khớp, yêu cầu bị từ chối. Chỉ cấu hình credential khi owner duyệt triển khai.
- `GUIDES_LOCAL_ORIGIN` và `GUIDES_VERIFY_TEST_ORIGIN` chỉ chấp nhận localhost/127.0.0.1. Không cấu hình trên hosted. Runner gọi production chỉ khi đích đã xác minh; không truyền nội dung hoặc ảnh riêng vào site trước khi bài được Admin xếp lịch.
- Số liệu Admin: tổng, nháp, công khai, chờ phát hành, chờ duyệt và theo danh mục; lọc ngày và CSV. Không có tracking lượt đọc/CTA trong bản này.

## Vận hành xuất bản trên Pages

Chỉ workflow Pages nhận hook Cẩm nang; giữ nguyên `robots.txt`, `sitemap.xml` trong Git và workflow sản phẩm. Môi trường `guides-publication` chỉ cho nhánh `main`, chứa secret worker, không chứa credential Importer.

1. Một runner tin cậy ở phía server gọi `node scripts/guides/worker.mjs build "$RUNNER_TEMP/guides-job" sitemap.xml`, dùng secret `GUIDES_WORKER_SECRET` và URL CMS. Chạy sau bước checkout; job chưa đến giờ (Việt Nam) không nằm trong snapshot. Một runner/đợt tại một thời điểm để hai artifact không ghi đè nhau; dùng concurrency hiện có của Pages. Kích hoạt build bằng workflow_dispatch do hệ thống xuất bản kiểm soát hoặc lịch server được owner duyệt. Không cấp token GitHub cho Admin/browser. Không đổi workflow Product SEO.
2. Sau bước tạo `_site` hiện hữu nhưng trước Upload Artifact, chạy `node scripts/guides/pages-artifact.mjs "$RUNNER_TEMP/guides-job/artifact" _site`. Script chỉ chép bộ HTML/JSON/WebP của Cẩm nang và nối `/cam-nang/sitemap.xml` vào **sitemap bên trong _site**, không sửa sitemap gốc trong Git. Bỏ qua thư mục receipts/private-media khi upload public. Không ghi lại giá vào HTML bài; card sản phẩm liên quan lấy catalog public và dùng renderer + Daily Deal hiện hành.
3. Sau khi Pages deploy thành công, chạy `node scripts/guides/worker.mjs confirm "$RUNNER_TEMP/guides-job"`. Giữa các jobs chỉ truyền receipt/artefact cần thiết bằng dữ liệu nội bộ, không truyền secret hoặc bản nháp. Worker đối chiếu hash SHA-256 của HTML thực tế tại URL công khai và sitemap con; xác minh thất bại giữ trạng thái Chờ triển khai, không báo Đã xuất bản. Có thể retry confirm độc lập. Canonical và schema được xuất tĩnh.
4. Gỡ bài: trang cũ thay bằng noindex, khỏi sitemap, không còn nội dung bài. Đổi slug: URL cũ giữ trang hướng dẫn đến URL mới, có canonical cho đích, không giả lập HTTP 301 trên Pages. Slug đã giữ chỗ không tái cấp cho bài khác.

Khi `GUIDES_CMS_ENABLED=true`, workflow kiểm tra hàng chờ mỗi 15 phút theo lịch GitHub Actions (có thể trễ khi runner bận); đồng thời vẫn build khi push main hoặc chạy tay. Không xếp lịch bài thử lên production để chứng minh cron. Deploy HTML rỗng và kiểm tra worker có thể xác minh hạ tầng, không thay thế nghiệm thu bài đầu tiên. Dùng [GitHub Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) và [Supabase Edge authorization](https://supabase.com/docs/guides/functions/auth) làm tham chiếu.

## Kiểm thử

- Node: `node --test scripts/guides/*.test.mjs scripts/seo/*.test.mjs scripts/v3/*.test.cjs`. 500 bài mẫu chỉ sinh trong bộ test bộ nhớ; kiểm tra artifact không ghi đè storefront/sitemap sản phẩm, noindex, tiêu đề/CSP và slug.
- Deno: `deno test --allow-read --allow-env=NODE_ENV supabase/tests/guides.test.mjs`. Dùng PGlite chạy migration thật trong PostgreSQL WASM và Edge handler thật; Auth/Storage transport local. Case: chặn truy cập trái quyền, nguồn, save, tạo danh mục đề xuất, upload/reuse, dedup, duyệt, hẹn giờ, build, bằng chứng HTML, đổi slug, gỡ và khôi phục phiên bản. Preview ở ngoài repository, chỉ bind loopback và không có dữ liệu production.
- Rollback: dừng dispatch/worker riêng Cẩm nang; chặn credential mới hoặc tắt Edge Cẩm nang, rollback artifact Pages về bản trước nếu cần. Không xóa schema/media đã có nội dung; không reset main hoặc sửa database/module cũ.
