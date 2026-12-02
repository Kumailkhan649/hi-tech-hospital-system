export default function FormModal({
  title,
  onClose,
  onSubmit,
  children,
  size = 'lg',
  submitLabel = 'Save',
  submitDisabled = false
}) {

  return (

    <div
      className="modal d-block"
      style={{
        background:'rgba(0,0,0,0.45)'
      }}
    >

      <div className={`modal-dialog modal-${size} modal-dialog-centered`}>

        <div className="modal-content rounded-4 shadow">


          <div className="modal-header border-bottom">

            <h5 className="modal-title text-brand-navy fw-bold">
              {title}
            </h5>


            <button
              type="button"
              className="btn-close"
              onClick={onClose}
            />

          </div>



          <form onSubmit={onSubmit}>


            <div
              className="modal-body"
              style={{
                maxHeight:'70vh',
                overflowY:'auto'
              }}
            >

              {children}

            </div>



            <div className="modal-footer border-top">


              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={onClose}
              >
                Cancel
              </button>


              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitDisabled}
              >
                {submitLabel}
              </button>


            </div>


          </form>


        </div>

      </div>


    </div>

  )
}