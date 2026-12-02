import axiosClient from './axiosClient.js';

const root = '/private-patient-management';

// All Dates searches are server-side, across every paginated appointment visit.
// Date-scoped requests keep the original API behavior.
function listingParams(date, page, options = {}) {
  return {
    page,
    ...(options.allDates ? { all_dates: 1 } : { date }),
    ...(options.search ? { search: options.search } : {}),
  };
}

export function listPrivateVisits(date, page = 1, options = {}) {
  return axiosClient.get(`${root}/visits`, { params: listingParams(date, page, options) });
}

export function listAssignedPrivateVisits(date, page = 1, options = {}) {
  return axiosClient.get(`${root}/selected`, { params: listingParams(date, page, options) });
}

export function assignPrivateVisits(date, appointmentIds) {
  return axiosClient.post(`${root}/selections`, {
    date,
    appointment_ids: appointmentIds,
  });
}

export function removePrivateVisit(appointmentId) {
  return axiosClient.delete(`${root}/selections/${appointmentId}`);
}
