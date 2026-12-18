import { Button } from '../atoms/Button.jsx';
import { Input } from '../atoms/Input.jsx';
import { Select } from '../atoms/Select.jsx';
import { Card } from '../atoms/Card.jsx';
import { Badge } from '../atoms/Badge.jsx';
import { NavBar } from '../molecules/NavBar.jsx';
import { Modal } from '../molecules/Modal.jsx';
import { Toast } from '../molecules/Toast.jsx';

export function ComponentGallery() {
  return (
    <div className="espacio-gallery">
      <NavBar links={[{ label: 'Spaces', href: '#spaces' }, { label: 'Bookings', href: '#bookings' }]} />
      <Card title="ESPACIO Atomic Design Gallery">
        Eight generic components documented with ESPACIO Tokens.
      </Card>
      <div className="espacio-gallery__row">
        <Button>Reserve</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="ghost">Details</Button>
        <Button disabled>Disabled</Button>
      </div>
      <div className="espacio-gallery__row">
        <Input id="gallery-email" label="Email" placeholder="name@example.com" />
        <Select id="gallery-role" label="Role" options={[{ value: 'student', label: 'Student' }, { value: 'admin', label: 'Admin' }]} />
      </div>
      <div className="espacio-gallery__row">
        <Badge tone="primary">Primary</Badge>
        <Badge tone="success">Success</Badge>
        <Badge tone="warning">Warning</Badge>
        <Badge tone="danger">Danger</Badge>
      </div>
      <Toast message="Release QA environment is ready." />
      <Modal open={false} title="Example modal">Modal content appears here.</Modal>
    </div>
  );
}
