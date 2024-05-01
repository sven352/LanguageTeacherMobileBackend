import react from 'react';
import Modal from '@mui/material/Modal';
import Box from '@mui/material/Box';



function SettingsModal({settingsOpen, setSettingOpen}: any) {
    const handleOpen = () => setSettingOpen(true);
    const handleClose = () => setSettingOpen(false);
    return (
        <div className="settins-Modal">
        <h1>Settings</h1>
        </div>
    );
    return (
        <div>
          <button onClick={handleOpen}>Open modal</button>
          <Modal
            open={open}
            onClose={handleClose}
            aria-labelledby="modal-modal-title"
            aria-describedby="modal-modal-description"
          >
            <Box sx={style}>
              <Typography id="modal-modal-title" variant="h6" component="h2">
                Text in a modal
              </Typography>
              <Typography id="modal-modal-description" sx={{ mt: 2 }}>
                Duis mollis, est non commodo luctus, nisi erat porttitor ligula.
              </Typography>
            </Box>
          </Modal>
        </div>
      );
    }

export default SettingsModal;