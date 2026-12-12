<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Loan Agreement - {{ $loan_number }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 14mm 16mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: "DejaVu Sans", sans-serif;
            font-size: 10.5px;
            line-height: 1.42;
            color: #111827;
            margin: 0;
            padding: 0;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .header-logo-cell {
            width: 72px;
            vertical-align: middle;
        }
        .header-logo {
            width: 64px;
            height: 64px;
            object-fit: contain;
        }
        .header-text-cell {
            text-align: center;
            vertical-align: middle;
            padding-right: 48px;
        }
        .coop-name {
            font-size: 14px;
            font-weight: bold;
            letter-spacing: 0.4px;
            text-transform: uppercase;
            margin: 0;
        }
        .coop-address {
            font-size: 9px;
            color: #374151;
            margin: 2px 0 0 0;
        }
        .doc-title {
            text-align: center;
            font-size: 14px;
            font-weight: bold;
            margin: 6px 0 12px 0;
        }
        .meta-line {
            text-align: right;
            font-size: 8.5px;
            color: #4b5563;
            margin-bottom: 6px;
        }
        .section-heading {
            font-size: 11px;
            font-weight: bold;
            margin: 10px 0 6px 0;
        }
        .info-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }
        .info-table td {
            border: 1px solid #374151;
            padding: 4px 7px;
            font-size: 10px;
            vertical-align: top;
        }
        .info-label {
            width: 34%;
            font-weight: bold;
            background-color: #f9fafb;
        }
        .info-value {
            width: 66%;
        }
        .loan-amount-line {
            margin: 10px 0;
            font-size: 11px;
            font-weight: bold;
        }
        .amount-underline {
            display: inline-block;
            min-width: 190px;
            border-bottom: 1px solid #111827;
            padding: 0 8px 1px 8px;
            font-weight: bold;
        }
        .clause {
            text-align: justify;
            margin: 6px 0 8px 0;
        }
        .installment-table {
            width: 100%;
            border-collapse: collapse;
            margin: 8px 0 12px 0;
            table-layout: fixed;
        }
        .installment-table th,
        .installment-table td {
            border: 1px solid #111827;
            padding: 6px 5px;
            text-align: center;
            font-size: 9px;
            word-wrap: break-word;
        }
        .installment-table th {
            font-weight: bold;
            background-color: #f3f4f6;
            vertical-align: middle;
        }
        .installment-table td {
            height: 26px;
            font-size: 10px;
            font-weight: bold;
        }
        .sig-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 22px;
        }
        .sig-table td {
            width: 50%;
            text-align: center;
            vertical-align: bottom;
            padding: 0 14px;
        }
        .sig-line {
            border-top: 1px solid #111827;
            padding-top: 4px;
            font-size: 9px;
            font-weight: bold;
            margin-top: 20px;
        }
        .co-borrower-box {
            margin-top: 16px;
        }
        .co-borrower-heading {
            text-align: center;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 6px;
            text-transform: uppercase;
        }
        .approval-section {
            margin-top: 18px;
        }
        .approval-heading {
            font-size: 10px;
            font-weight: bold;
            margin-bottom: 16px;
        }
        .gm-block {
            width: 240px;
            margin-top: 18px;
        }
        .gm-line {
            border-top: 1px solid #111827;
            padding-top: 4px;
            font-size: 10px;
        }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td class="header-logo-cell">
                @if($logo_path)
                    <img src="{{ $logo_path }}" alt="Cooperative Logo" class="header-logo">
                @endif
            </td>
            <td class="header-text-cell">
                <p class="coop-name">{{ $rendered['header_cooperative'] }}</p>
                <p class="coop-address">{{ $rendered['header_address'] }}</p>
            </td>
        </tr>
    </table>

    <div class="meta-line">
        Agreement No: {{ $agreement_number }} &bull; Loan Ref: {{ $loan_number }}
    </div>

    <div class="doc-title">{{ $rendered['title'] }}</div>

    <div class="section-heading">1. IMPORMASYON NG MIYEMBRO</div>
    <table class="info-table">
        <tr>
            <td class="info-label">PANGALAN</td>
            <td class="info-value">{{ $borrower['name'] ?: ' ' }}</td>
        </tr>
        <tr>
            <td class="info-label">EDAD</td>
            <td class="info-value">{{ $borrower['age'] ?: ' ' }}</td>
        </tr>
        <tr>
            <td class="info-label">ADDRESS</td>
            <td class="info-value">{{ $borrower['address'] ?: ' ' }}</td>
        </tr>
        <tr>
            <td class="info-label">CONTACT NO.</td>
            <td class="info-value">{{ $borrower['contact_no'] ?: ' ' }}</td>
        </tr>
        <tr>
            <td class="info-label">PANGALAN NG ASAWA</td>
            <td class="info-value">{{ $borrower['spouse_name'] ?: ' ' }}</td>
        </tr>
    </table>

    <div class="loan-amount-line">
        2. HALAGA NG INUUTANG:&nbsp;&nbsp;&nbsp;&#8369;
        <span class="amount-underline">{{ $loan_details['loan_amount_formatted'] }}</span>
    </div>

    <div class="section-heading">3. KASUNDUAN SA TERMINO AT HALAGA NG PAGBABAYAD:</div>
    <p class="clause">{{ $rendered['promise_clause'] }}</p>

    <table class="installment-table">
        <thead>
            <tr>
                <th>LOAN INSTALLMENT<br>(Principal)</th>
                <th>LOAN INSTALLMENT<br>(Interest)</th>
                @if(!empty($template['show_insurance_column']))
                    <th>INSURANCE</th>
                @endif
                @if(!empty($template['show_share_capital_column']))
                    <th>SHARE CAPITAL</th>
                @endif
                @if(!empty($template['show_savings_column']))
                    <th>SAVINGS</th>
                @endif
                <th>{{ $rendered['total_column_label'] }}</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>&#8369; {{ $loan_details['principal_installment_formatted'] }}</td>
                <td>&#8369; {{ $loan_details['interest_installment_formatted'] }}</td>
                @if(!empty($template['show_insurance_column']))
                    <td>&#8369; {{ $loan_details['insurance_installment_formatted'] }}</td>
                @endif
                @if(!empty($template['show_share_capital_column']))
                    <td>&#8369; {{ $loan_details['share_capital_installment_formatted'] }}</td>
                @endif
                @if(!empty($template['show_savings_column']))
                    <td>&#8369; {{ $loan_details['savings_installment_formatted'] }}</td>
                @endif
                <td>&#8369; {{ $loan_details['total_payment_formatted'] }}</td>
            </tr>
        </tbody>
    </table>

    <p class="clause">4. {{ $rendered['penalty_clause'] }}</p>

    @if(!empty($rendered['signing_clause']))
        <p class="clause">{{ $rendered['signing_clause'] }}</p>
    @endif

    <table class="sig-table">
        <tr>
            <td>
                <div class="sig-line">{{ $rendered['borrower_signature_label'] }}</div>
            </td>
            <td>
                <div class="sig-line">{{ $rendered['witness_signature_label'] }}</div>
            </td>
        </tr>
    </table>

    @if(!empty($template['include_co_borrower']) && !empty($rendered['co_borrower_clause']))
        <div class="co-borrower-box">
            @if(!empty($rendered['co_borrower_heading']))
                <div class="co-borrower-heading">{{ $rendered['co_borrower_heading'] }}</div>
            @endif
            <p class="clause">{{ $rendered['co_borrower_clause'] }}</p>
            <table class="sig-table">
                <tr>
                    <td>
                        <div class="sig-line">{{ $rendered['co_borrower_signature_label'] }}</div>
                    </td>
                    <td>
                        <div class="sig-line">{{ $rendered['witness_signature_label'] }}</div>
                    </td>
                </tr>
            </table>
        </div>
    @endif

    <div class="approval-section">
        @if(!empty($rendered['approval_heading']))
            <div class="approval-heading">{{ $rendered['approval_heading'] }}</div>
        @endif
        @if(!empty($rendered['approval_clause']))
            <p class="clause">{{ $rendered['approval_clause'] }}</p>
        @endif
        <div class="gm-block">
            <div class="gm-line">
                <strong>{{ $rendered['general_manager_name'] }}</strong>@if(!empty($rendered['general_manager_title'])), {{ $rendered['general_manager_title'] }}@endif
            </div>
        </div>
    </div>
</body>
</html>
