<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="icon" type="image/png" href="{{ config('cooperative.logo_url', '/images/Logo.png') }}">
    <title>{{ config('cooperative.name') }}</title>
    @php
        $coopBrand = [
            'name' => config('cooperative.name'),
            'shortName' => config('cooperative.short_name'),
            'tagline' => config('cooperative.tagline'),
            'email' => config('cooperative.email'),
            'address' => config('cooperative.address'),
            'phone' => config('cooperative.phone'),
            'logoUrl' => config('cooperative.logo_url'),
        ];
    @endphp
    <script>
        window.__COOP_BRAND__ = @json($coopBrand);
    </script>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/react/main.tsx'])
</head>
<body>
    <div id="app"></div>
</body>
</html>
