import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import axiosClient from '../api/axiosClient.js'

export default function RadiologyReportPrint() {
    const { id } = useParams()

    const [request, setRequest] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        loadRequest()
    }, [id])

    async function loadRequest() {
        try {
            setLoading(true)
            setError('')

            const response = await axiosClient.get(
                `/radiology-requests/${id}`
            )

            setRequest(response.data.data ?? response.data)

        } catch (err) {
            console.error(err)

            setError(
                err.response?.data?.message ||
                'Unable to load radiology report.'
            )
        } finally {
            setLoading(false)
        }
    }

    function handlePrint() {
        window.print()
    }

    if (loading) {
        return (
            <div style={styles.center}>
                Loading radiology report...
            </div>
        )
    }

    if (error) {
        return (
            <div style={styles.center}>
                <h2>Unable to load report</h2>
                <p>{error}</p>
            </div>
        )
    }

    if (!request) {
        return (
            <div style={styles.center}>
                Radiology request not found.
            </div>
        )
    }

    const patientName =
        request.patient?.name ||
        request.patient?.full_name ||
        '-'

    const doctorName =
        request.doctor?.user?.name ||
        request.doctor?.name ||
        '-'

    const radiologistName =
        request.radiologist?.name ||
        '-'

    const scanType = formatScanType(request.scan_type)

    const requestDate = request.created_at
        ? new Date(request.created_at).toLocaleString()
        : '-'

    const status = formatStatus(request.status)

    const images = request.images || []

    return (
        <div className="print-page">

            {                   }

            <div className="no-print print-actions">

                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="back-button"
                >
                    ← Back
                </button>

                <button
                    type="button"
                    onClick={handlePrint}
                    className="print-button"
                >
                    🖨 Print / Save PDF
                </button>

            </div>


            {            }

            <div className="report-container">

                {            }

                <div className="report-header">

                    <div>
                        <h1>HI TECH</h1>
                        <h2>DIAGNOSTIC CENTRE</h2>
                        <p>
                            Care Today, Healthier Tomorrow.
                        </p>
                    </div>

                    <div className="report-title">
                        <h2>RADIOLOGY REPORT</h2>
                        <p>
                            Report #{request.id}
                        </p>
                    </div>

                </div>


                <div className="divider" />


                {                         }

                <section className="report-section">

                    <h3>Patient Information</h3>

                    <div className="info-grid">

                        <div>
                            <span>Patient Name</span>
                            <strong>{patientName}</strong>
                        </div>

                        <div>
                            <span>Doctor</span>
                            <strong>{doctorName}</strong>
                        </div>

                        <div>
                            <span>Scan Type</span>
                            <strong>{scanType}</strong>
                        </div>

                        <div>
                            <span>Request Date</span>
                            <strong>{requestDate}</strong>
                        </div>

                    </div>

                </section>


                {            }

                <section className="report-section">

                    <h3>Examination Status</h3>

                    <div className="status-row">
                        <span>Status</span>

                        <strong>
                            {status}
                        </strong>
                    </div>

                </section>


                {                      }

                <section className="report-section report-text-section">

                    <h3>Radiologist Report</h3>

                    <div className="report-text">

                        {request.report || 'No radiology report available.'}

                    </div>

                </section>


                {            }

                {images.length > 0 && (

                    <section className="report-section images-section">

                        <h3>Radiology Images</h3>

                        <div className="image-grid">

                            {images.map((image) => {

                                const imageUrl =
                                    image.url ||
                                    image.file_url ||
                                    `${window.location.origin}/storage/${image.file_path}`

                                return (
                                    <div
                                        className="report-image"
                                        key={image.id}
                                    >

                                        {image.file_type?.startsWith('image/') ? (
                                            <img
                                                src={imageUrl}
                                                alt="Radiology"
                                            />
                                        ) : (
                                            <div className="pdf-file">
                                                PDF Document
                                            </div>
                                        )}

                                    </div>
                                )
                            })}

                        </div>

                    </section>

                )}


                {                 }

                <section className="signature-section">

                    <div>

                        <span>Radiologist</span>

                        <strong>
                            {radiologistName}
                        </strong>

                    </div>

                    <div className="signature">

                        <span>Signature</span>

                        <div className="signature-line" />

                    </div>

                </section>


                {            }

                <div className="report-footer">

                    <p>
                        HI TECH DIAGNOSTIC CENTRE
                    </p>

                    <p>
                        This report is generated electronically.
                    </p>

                </div>

            </div>


            <style>{`

                * {
                    box-sizing: border-box;
                }

                body {
                    margin: 0;
                    background: #f3f6fa;
                    font-family:
                        Arial,
                        Helvetica,
                        sans-serif;
                    color: #172033;
                }

                .print-page {
                    min-height: 100vh;
                    padding: 30px;
                }

                .print-actions {
                    display: flex;
                    justify-content: space-between;
                    max-width: 900px;
                    margin: 0 auto 20px;
                }

                .back-button,
                .print-button {
                    border: none;
                    border-radius: 6px;
                    padding: 11px 18px;
                    font-size: 14px;
                    cursor: pointer;
                }

                .back-button {
                    background: #ffffff;
                    border: 1px solid #cbd5e1;
                    color: #334155;
                }

                .print-button {
                    background: #1769e8;
                    color: white;
                }

                .report-container {
                    max-width: 900px;
                    margin: auto;
                    background: white;
                    padding: 45px;
                    box-shadow:
                        0 5px 25px rgba(0, 0, 0, 0.08);
                }

                .report-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 30px;
                }

                .report-header h1 {
                    margin: 0;
                    font-size: 27px;
                    letter-spacing: 1px;
                    color: #0b315f;
                }

                .report-header h2 {
                    margin: 3px 0 0;
                    font-size: 16px;
                    color: #36577c;
                    letter-spacing: .5px;
                }

                .report-header p {
                    margin: 8px 0 0;
                    font-size: 12px;
                    color: #64748b;
                }

                .report-title {
                    text-align: right;
                }

                .report-title h2 {
                    margin: 0;
                    font-size: 21px;
                    color: #0b315f;
                }

                .report-title p {
                    margin-top: 7px;
                    font-size: 12px;
                }

                .divider {
                    height: 2px;
                    background: #0b315f;
                    margin: 25px 0;
                }

                .report-section {
                    margin-top: 28px;
                }

                .report-section h3 {
                    margin: 0 0 15px;
                    font-size: 15px;
                    color: #0b315f;
                    border-bottom: 1px solid #e2e8f0;
                    padding-bottom: 8px;
                }

                .info-grid {
                    display: grid;
                    grid-template-columns:
                        repeat(2, 1fr);
                    gap: 20px;
                }

                .info-grid div {
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                }

                .info-grid span,
                .status-row span,
                .signature span {
                    font-size: 11px;
                    color: #64748b;
                }

                .info-grid strong {
                    font-size: 14px;
                    color: #172033;
                }

                .status-row {
                    display: flex;
                    gap: 15px;
                    align-items: center;
                }

                .status-row strong {
                    padding: 5px 11px;
                    border-radius: 5px;
                    background: #e0f2fe;
                    color: #0369a1;
                    font-size: 12px;
                }

                .report-text {
                    min-height: 140px;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 18px;
                    font-size: 14px;
                    line-height: 1.7;
                    white-space: pre-wrap;
                }

                .image-grid {
                    display: grid;
                    grid-template-columns:
                        repeat(2, 1fr);
                    gap: 20px;
                }

                .report-image {
                    border: 1px solid #dbe3ec;
                    padding: 8px;
                    text-align: center;
                    page-break-inside: avoid;
                }

                .report-image img {
                    width: 100%;
                    max-height: 380px;
                    object-fit: contain;
                }

                .pdf-file {
                    padding: 50px 10px;
                    color: #64748b;
                }

                .signature-section {
                    margin-top: 55px;
                    display: flex;
                    justify-content: space-between;
                    gap: 100px;
                }

                .signature-section > div {
                    min-width: 220px;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }

                .signature-section strong {
                    font-size: 14px;
                }

                .signature-line {
                    width: 220px;
                    border-bottom: 1px solid #334155;
                    margin-top: 20px;
                }

                .report-footer {
                    margin-top: 50px;
                    padding-top: 15px;
                    border-top: 1px solid #e2e8f0;
                    display: flex;
                    justify-content: space-between;
                    font-size: 10px;
                    color: #64748b;
                }

                @media print {

                    @page {
                        size: A4;
                        margin: 15mm;
                    }

                    body {
                        background: white;
                    }

                    .no-print {
                        display: none !important;
                    }

                    .print-page {
                        padding: 0;
                        min-height: auto;
                    }

                    .report-container {
                        max-width: none;
                        box-shadow: none;
                        padding: 0;
                    }

                    .report-section {
                        page-break-inside: avoid;
                    }

                    .report-text-section {
                        page-break-inside: auto;
                    }

                    .images-section {
                        page-break-before: auto;
                    }

                }

                @media (max-width: 700px) {

                    .print-page {
                        padding: 10px;
                    }

                    .report-container {
                        padding: 25px;
                    }

                    .report-header {
                        flex-direction: column;
                    }

                    .report-title {
                        text-align: left;
                    }

                    .info-grid {
                        grid-template-columns: 1fr;
                    }

                    .image-grid {
                        grid-template-columns: 1fr;
                    }

                    .signature-section {
                        flex-direction: column;
                    }

                }

            `}</style>

        </div>
    )
}


function formatScanType(type) {

    const values = {
        ct_scan: 'CT Scan',
        mri: 'MRI',
        xray: 'X-Ray',
        ultrasound: 'Ultrasound',
        echo: 'Echo',
        other: 'Other',
    }

    return values[type] || type || '-'
}


function formatStatus(status) {

    const values = {
        pending: 'Pending',
        scan_in_progress: 'Scan In Progress',
        report_pending: 'Report Pending',
        completed: 'Completed',
    }

    return values[status] || status || '-'
}


const styles = {
    center: {
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Arial, sans-serif',
        color: '#172033',
    },
}