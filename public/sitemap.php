<?php
header("Content-Type: application/xml; charset=utf-8");

// الاتصال بقاعدة البيانات
$host = "localhost";
$dbname = "noor_stations";
$user = "db_user";
$pass = "db_pass";

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    die("Database connection failed: " . $e->getMessage());
}

$today = date("Y-m-d");

echo '<?xml version="1.0" encoding="UTF-8"?>';
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

    <!-- الصفحة الرئيسية -->
    <url>
        <loc>https://noorstations.com/</loc>
        <lastmod><?= $today ?></lastmod>
        <changefreq>daily</changefreq>
        <priority>1.0</priority>
    </url>

    <!-- الصفحات الثابتة -->
    <?php
    $staticPages = [
        ['loc' => '/services', 'freq' => 'weekly', 'priority' => 0.8],
        ['loc' => '/feedback', 'freq' => 'weekly', 'priority' => 0.6],
        ['loc' => '/contact', 'freq' => 'monthly', 'priority' => 0.5],
    ];

    foreach ($staticPages as $path => $data) {
        echo "<url>
        <loc>https://noorstations.com{$path}</loc>
        <lastmod>{$today}</lastmod>
        <changefreq>{$data['freq']}</changefreq>
        <priority>{$data['priority']}</priority>
      </url>";
    }
    ?>

</urlset>