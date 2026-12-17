@extends('emails.layout')

@section('content')
    <h2>{{ $title }}</h2>

    <p>Dear {{ $loan->user?->personalData?->first_name ?? 'Member' }},</p>

    <p>{{ $bodyMessage }}</p>

    <p><strong>Loan reference:</strong> {{ $loan->loan_number }}</p>
    <p><strong>Requested amount:</strong> ₱{{ number_format((float) $loan->loan_amount, 2) }}</p>

    <p>You can sign in to {{ config('cooperative.name') }} to review your loan details.</p>

    <p>Best regards,<br><strong>{{ config('cooperative.name') }}</strong></p>
@endsection
