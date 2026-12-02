import { useState } from 'react';
import axiosClient from '../api/axiosClient.js';
import { uploadPatientDocument } from '../api/patients.js';
import {
  LAB_PROFILES,
  blankParameters,
  profileForTest,
} from '../utils/labProfiles.js';
import '../pages/lab-requests-step18.css';
import { requestSiteConfirm } from './siteDialogs/siteDialogBridge.js' // HITECH_STEP31_SITE_DIALOGS


const FLAGS = [
  ['not_assessed', 'Not assessed'],
  ['normal', 'Normal'],
  ['low', 'Low'],
  ['high', 'High'],
  ['abnormal', 'Abnormal'],
  ['critical', 'Critical'],
];

function errorText(error) {
  const errors = error?.response?.data?.errors;

  return (
    (errors &&
      Object.values(errors).flat().join(' · ')) ||
    error?.response?.data?.message ||
    error?.message ||
    'Unable to save result.'
  );
}

function savedResult(row) {
  return row?.result && typeof row.result === 'object'
    ? row.result
    : null;
}

export default function StructuredLabEditor({
  row,
  canEdit,
  canUpload,
  onCancel,
  onSaved,
  onBusyChange,
}) {
  const saved = savedResult(row);
  const structured = saved?.structured_data;

  const detected = profileForTest(row?.test_type);

  const initialProfile =
    structured?.profile && LAB_PROFILES[structured.profile]
      ? structured.profile
      : detected;

  const existingStructured = !!(
    structured?.parameters?.length &&
    LAB_PROFILES[structured.profile]
  );

  const [mode, setMode] = useState(
    existingStructured || (!saved && detected)
      ? 'structured'
      : 'text'
  );

  const [profile, setProfile] = useState(
    initialProfile || ''
  );

  const [parameters, setParameters] = useState(
    existingStructured
      ? structured.parameters.map((p) => ({
          key: String(p.key || ''),
          name: String(p.name || ''),
          unit: String(p.unit || ''),
          value: String(p.value ?? ''),
          reference_range: String(
            p.reference_range || ''
          ),
          flag: String(
            p.flag || 'not_assessed'
          ),
        }))
      : blankParameters(initialProfile)
  );

  const [textResult, setTextResult] = useState(
    String(saved?.result || '')
  );

  const [notes, setNotes] = useState(
    String(saved?.notes || '')
  );

  const [attachment, setAttachment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function chooseMode(next) {
    if (next === mode) return;

    if (
      saved &&
      !await requestSiteConfirm(
        next === 'structured'
          ? 'Switching to structured entry will replace the saved free-text findings on Save. Continue?'
          : 'Switching to free text will remove the parameter table on Save. Continue?'
      )
    ) {
      return;
    }

    setMode(next);
    setError('');
  }

  async function chooseProfile(next) {
    if (
      parameters.some((p) =>
        String(p.value || '').trim()
      ) &&
      !await requestSiteConfirm(
        'Changing the test form will clear the entered parameter values. Continue?'
      )
    ) {
      return;
    }

    setProfile(next);
    setParameters(blankParameters(next));
    setError('');
  }

  function editParameter(index, field, value) {
    setParameters((previous) =>
      previous.map((p, i) =>
        i === index
          ? { ...p, [field]: value }
          : p
      )
    );
  }

  async function submit(event) {
    event.preventDefault();

    if (!canEdit || saving) return;

    let payload;

    if (mode === 'structured') {
      if (!profile || !LAB_PROFILES[profile]) {
        setError(
          'Select a supported investigation form.'
        );
        return;
      }

      const rows = parameters
        .filter(
          (p) =>
            String(p.value ?? '').trim() !== ''
        )
        .map((p) => ({
          key: p.key,
          name: p.name.trim(),
          value: String(p.value).trim(),
          unit: String(p.unit || '').trim(),
          reference_range: String(
            p.reference_range || ''
          ).trim(),
          flag: p.flag || 'not_assessed',
        }));

      if (!rows.length) {
        setError(
          'At least one actual measured result is required.'
        );
        return;
      }

      if (
        rows.some(
          (p) =>
            p.flag !== 'not_assessed' &&
            !p.reference_range
        )
      ) {
        setError(
          'A lab-approved reference range is required for every assessed flag.'
        );
        return;
      }

      if (
        rows.length !== parameters.length &&
        !await requestSiteConfirm(
          'Some parameters are blank and will not be included. Save this partial panel?'
        )
      ) {
        return;
      }

      payload = {
        structured_data: {
          version: 1,
          profile,
          parameters: rows,
        },
      };
    } else {
      if (!textResult.trim()) {
        setError(
          'Enter the actual laboratory findings.'
        );
        return;
      }

      payload = {
        result: textResult.trim(),
        structured_data: null,
      };
    }

    if (
      saved?.verified_at &&
      !await requestSiteConfirm(
        'This verified result will be changed and must be verified again. Continue?'
      )
    ) {
      return;
    }

    setError('');
    setSaving(true);
    onBusyChange(true);

    try {
                                              
      if (attachment && canUpload) {
        const form = new FormData();

        form.append(
          'title',
          `Lab Report - ${row.test_type || row.id}`
        );

        form.append('file', attachment);

        const uploaded =
          await uploadPatientDocument(
            row.patient.id,
            form
          );

        const url =
          uploaded.data?.data?.file_url ??
          uploaded.data?.file_url;

        if (!url) {
          throw new Error(
            'File uploaded but report URL was not returned.'
          );
        }

        payload.report_file = url;
      }

      payload.notes = notes.trim() || null;

      if (saved?.id) {
                                                        
        await axiosClient.put(
          `/lab-results/${saved.id}`,
          payload
        );
      } else {
                                          
        await axiosClient.post(
          `/lab-requests/${row.id}/result`,
          {
            lab_request_id: row.id,
            ...payload,
          }
        );
      }

      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="htl-dialog-body htl18-form">

        <div className="htl18-patient">
          <strong>
            {row.patient?.full_name ||
              row.patient?.name ||
              'Patient'}
          </strong>

          <span>
            {row.patient?.patient_id ||
              `Patient #${row.patient?.id ?? '—'}`}
          </span>

          <span>
            Test: {row.test_type || '—'}
          </span>
        </div>

        <div
          className="htl18-mode"
          role="group"
          aria-label="Lab result format"
        >
          <button
            type="button"
            className={
              mode === 'structured' ? 'active' : ''
            }
            disabled={
              !canEdit || !initialProfile
            }
            onClick={async () =>
              await chooseMode('structured')
            }
          >
            Parameter-wise Form
          </button>

          <button
            type="button"
            className={
              mode === 'text' ? 'active' : ''
            }
            disabled={!canEdit}
            onClick={async () =>
              await chooseMode('text')
            }
          >
            Plain Text (Legacy)
          </button>
        </div>

        {mode === 'structured' ? (
          <>
            <label className="htl18-profile-label">
              Investigation Profile

              <select
                value={profile}
                disabled={!canEdit}
                onChange={async (e) =>
                  await chooseProfile(e.target.value)
                }
              >
                {Object.entries(
                  LAB_PROFILES
                ).map(([key, item]) => (
                  <option
                    key={key}
                    value={key}
                  >
                    {item.title}
                  </option>
                ))}
              </select>
            </label>

            <div className="htl18-explain">
              Unit labels are editable
              suggestions. Reference ranges
              are intentionally blank:
              use only laboratory-approved,
              method- and patient-appropriate
              ranges. Flags are manually
              selected, never automatically
              calculated.
            </div>

            <div className="htl18-table-wrap">
              <table className="htl18-table">
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Result *</th>
                    <th>Unit</th>
                    <th>Reference Range</th>
                    <th>Flag</th>
                  </tr>
                </thead>

                <tbody>
                  {parameters.map((p, index) => (
                    <tr key={p.key}>
                      <th scope="row">
                        {p.name}
                      </th>

                      <td>
                        <input
                          type="text"
                          aria-label={
                            `${p.name} result`
                          }
                          maxLength={100}
                          value={p.value}
                          disabled={
                            !canEdit || saving
                          }
                          onChange={(e) =>
                            editParameter(
                              index,
                              'value',
                              e.target.value
                            )
                          }
                          placeholder="Value"
                        />
                      </td>

                      <td>
                        <input
                          type="text"
                          aria-label={
                            `${p.name} unit`
                          }
                          maxLength={40}
                          value={p.unit}
                          disabled={
                            !canEdit || saving
                          }
                          onChange={(e) =>
                            editParameter(
                              index,
                              'unit',
                              e.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <input
                          type="text"
                          aria-label={
                            `${p.name} reference range`
                          }
                          maxLength={120}
                          value={
                            p.reference_range
                          }
                          disabled={
                            !canEdit || saving
                          }
                          onChange={(e) =>
                            editParameter(
                              index,
                              'reference_range',
                              e.target.value
                            )
                          }
                          placeholder="Approved range"
                        />
                      </td>

                      <td>
                        <select
                          aria-label={
                            `${p.name} flag`
                          }
                          value={p.flag}
                          disabled={
                            !canEdit || saving
                          }
                          onChange={(e) =>
                            editParameter(
                              index,
                              'flag',
                              e.target.value
                            )
                          }
                        >
                          {FLAGS.map(
                            ([value, label]) => (
                              <option
                                key={value}
                                value={value}
                              >
                                {label}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="htl18-help">
              Only parameters with entered
              result values will be saved.
              Blank parameters are omitted.
            </p>
          </>
        ) : (
          <label>
            Laboratory Findings / Result *

            <textarea
              rows={6}
              required
              value={textResult}
              disabled={
                !canEdit || saving
              }
              onChange={(e) =>
                setTextResult(e.target.value)
              }
              placeholder="Enter measured findings with units and approved ranges..."
            />
          </label>
        )}

        <label>
          Technician Notes

          <textarea
            rows={3}
            value={notes}
            disabled={
              !canEdit || saving
            }
            onChange={(e) =>
              setNotes(e.target.value)
            }
            placeholder="Sample, method and observations (optional)"
          />
        </label>

        {canUpload && (
          <label>
            Attach Report
            (optional: PDF, JPG or PNG;
            max 5 MB)

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              disabled={
                !canEdit || saving
              }
              onChange={(e) => {
                const file =
                  e.target.files?.[0] ||
                  null;

                if (
                  file &&
                  (
                    file.size >
                      5 * 1024 * 1024 ||
                    ![
                      'application/pdf',
                      'image/jpeg',
                      'image/png',
                    ].includes(file.type)
                  )
                ) {
                  setError(
                    'Select PDF, JPG or PNG under 5 MB.'
                  );

                  setAttachment(null);
                  e.target.value = '';
                } else {
                  setAttachment(file);
                  setError('');
                }
              }}
            />
          </label>
        )}

        <p className="htl18-help">
          Saving keeps the report in draft
          until authorized verification.
          Existing results remain linked
          to this Lab Request.
        </p>

        {error && (
          <p
            className="htl-error"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>

      <footer className="htl-dialog-footer">
        <button
          type="button"
          className="htl-secondary"
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="htl-primary"
          disabled={
            !canEdit || saving
          }
        >
          {saving
            ? 'Saving...'
            : saved?.id
              ? 'Save Updated Result'
              : 'Save Lab Result'}
        </button>
      </footer>
    </form>
  );
}