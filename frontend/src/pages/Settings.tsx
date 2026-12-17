import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Lock, Bell, Trash2, Save, Eye, EyeOff, Moon, Sun, Download, Upload, Shield, Database, Wrench } from 'lucide-react';
import { cn } from '../utils';
import { useAuth, useToast } from '../hooks';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';

export function Settings() {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();
  const { success, error: toastError } = useToast();
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'notifications' | 'data' | 'advanced'>('profile');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ full_name: fullName.trim() });
      success('Perfil actualizado');
    } catch (err) {
      toastError('Error al actualizar');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toastError('Las contraseñas no coinciden');
      return;
    }
    if (newPassword.length < 8) {
      toastError('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    setSaving(true);
    try {
      // In a real app, this would call an API endpoint
      success('Contraseña actualizada (simulado)');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toastError('Error al cambiar contraseña');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = () => {
    // In a real app, this would trigger a data export
    success('Exportación de datos iniciada (simulado)');
  };

  const handleDeleteAccount = async () => {
    if (confirm('¿Estás seguro? Esta acción no se puede deshacer. Se eliminarán todos tus vídeos y análisis.')) {
      if (confirm('Última confirmación: ¿Eliminar tu cuenta permanentemente?')) {
        try {
          await logout();
          navigate('/');
        } catch (err) {
          toastError('Error al eliminar cuenta');
        }
      }
    }
  };

  const tabs = [
    { id: 'profile', label: 'Perfil', icon: User },
    { id: 'security', label: 'Seguridad', icon: Lock },
    { id: 'notifications', label: 'Notificaciones', icon: Bell },
    { id: 'data', label: 'Datos', icon: Database },
    { id: 'advanced', label: 'Avanzado', icon: Wrench },
  ];

  return (
    <div className="min-h-screen bg-pulso-bg">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-pulso-border/50">
        <div className="container-main">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate(-1)} className="p-2 text-pulso-textSecondary hover:text-pulso-textPrimary rounded-lg hover:bg-pulso-bgSecondary">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pulso-lime to-pulso-violet flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-pulso-bg" />
                </div>
                <span className="font-bold text-lg text-pulso-textPrimary">PULSO</span>
              </div>
            </div>
            <h1 className="text-xl font-semibold text-pulso-textPrimary">Configuración</h1>
            <div className="w-16" />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-20 pb-12">
        <div className="container-main">
          {/* Tab Navigation */}
          <div className="flex flex-wrap gap-2 mb-8 border-b border-pulso-border pb-2">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id as any)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                  activeTab === id
                    ? 'bg-pulso-lime/20 text-pulso-lime border border-pulso-lime/50'
                    : 'text-pulso-textSecondary hover:text-pulso-textPrimary hover:bg-pulso-bgSecondary'
                )}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="max-w-3xl">
            {activeTab === 'profile' && <ProfileTab user={user} fullName={fullName} setFullName={setFullName} onSave={handleSaveProfile} saving={saving} />}
            {activeTab === 'security' && <SecurityTab onChangePassword={handleChangePassword} currentPassword={currentPassword} setCurrentPassword={setCurrentPassword} newPassword={newPassword} setNewPassword={setNewPassword} confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword} showCurrentPassword={showCurrentPassword} setShowCurrentPassword={setShowCurrentPassword} showNewPassword={showNewPassword} setShowNewPassword={setShowNewPassword} showConfirmPassword={showConfirmPassword} setShowConfirmPassword={setConfirmPassword} saving={saving} />}
            {activeTab === 'notifications' && <NotificationsTab />}
            {activeTab === 'data' && <DataTab onExport={handleExportData} />}
            {activeTab === 'advanced' && <AdvancedTab onDeleteAccount={handleDeleteAccount} />}
          </div>
        </div>
      </main>
    </div>
  );
}

function ProfileTab({ user, fullName, setFullName, onSave, saving }: any) {
  return (
    <Card variant="hover">
      <CardHeader>
        <h2 className="text-xl font-semibold text-pulso-textPrimary">Perfil</h2>
        <p className="text-pulso-textSecondary mt-1">Gestiona tu información personal</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pulso-lime to-pulso-violet flex items-center justify-center">
            <span className="text-2xl font-bold text-pulso-bg">{user?.full_name?.[0] || user?.email?.[0]?.toUpperCase()}</span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-pulso-textPrimary">{user?.full_name || 'Sin nombre'}</h3>
            <p className="text-pulso-textSecondary">{user?.email}</p>
            <Badge variant="lime" className="mt-2">{user?.is_superuser ? 'Administrador' : 'Usuario'}</Badge>
          </div>
        </div>

        <div className="border-t border-pulso-border pt-6">
          <Input
            label="Nombre completo"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Tu nombre"
          />
          <Button variant="primary" onClick={onSave} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>

        <div className="border-t border-pulso-border pt-6">
          <h4 className="font-medium text-pulso-textPrimary mb-3">Información de la cuenta</h4>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-pulso-textMuted">Email</dt>
              <dd className="font-medium text-pulso-textPrimary">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-pulso-textMuted">Miembro desde</dt>
              <dd className="font-medium text-pulso-textPrimary">{new Date(user?.created_at).toLocaleDateString('es-ES', { year: 'numeric', month: 'long' })}</dd>
            </div>
            <div>
              <dt className="text-pulso-textMuted">Último acceso</dt>
              <dd className="font-medium text-pulso-textPrimary">{user?.last_login ? new Date(user.last_login).toLocaleDateString('es-ES') : 'Nunca'}</dd>
            </div>
            <div>
              <dt className="text-pulso-textMuted">Estado</dt>
              <dd className="font-medium text-pulso-textPrimary">{user?.is_active ? 'Activo' : 'Inactivo'}</dd>
            </div>
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}

function SecurityTab({ 
  onChangePassword, currentPassword, setCurrentPassword, newPassword, setNewPassword, 
  confirmPassword, setConfirmPassword, showCurrentPassword, setShowCurrentPassword,
  showNewPassword, setShowNewPassword, showConfirmPassword, setShowConfirmPassword,
  saving 
}: any) {
  return (
    <Card variant="hover">
      <CardHeader>
        <h2 className="text-xl font-semibold text-pulso-textPrimary">Seguridad</h2>
        <p className="text-pulso-textSecondary mt-1">Cambia tu contraseña y gestiona sesiones</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <h4 className="font-medium text-pulso-textPrimary">Cambiar contraseña</h4>
          <Input
            label="Contraseña actual"
            type={showCurrentPassword ? 'text' : 'password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div className="relative">
            <Input
              label="Nueva contraseña"
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-3 top-[38px] text-pulso-textMuted hover:text-pulso-textPrimary"
            >
              {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          <div className="relative">
            <Input
              label="Confirmar nueva contraseña"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repite la contraseña"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-[38px] text-pulso-textMuted hover:text-pulso-textPrimary"
            >
              {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          <Button variant="primary" onClick={onChangePassword} disabled={saving}>
            {saving ? 'Actualizando...' : 'Actualizar contraseña'}
          </Button>
        </div>

        <div className="border-t border-pulso-border pt-6">
          <h4 className="font-medium text-pulso-textPrimary mb-3">Sesiones activas</h4>
          <div className="space-y-3">
            <SessionRow current />
            <SessionRow device="Chrome en Windows" location="Madrid, España" time="Hace 2 horas" />
            <SessionRow device="Safari en iPhone" location="Barcelona, España" time="Ayer" />
          </div>
          <Button variant="ghost" className="mt-4">Cerrar todas las sesiones</Button>
        </div>

        <div className="border-t border-pulso-border pt-6">
          <h4 className="font-medium text-pulso-textPrimary mb-3">Autenticación de dos factores</h4>
          <p className="text-pulso-textSecondary mb-4">Añade una capa extra de seguridad a tu cuenta</p>
          <Button variant="secondary">Activar 2FA</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SessionRow({ current, device, location, time }: any) {
  return (
    <div className="flex items-center justify-between p-3 bg-pulso-bgSecondary rounded-xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-pulso-bg flex items-center justify-center">
          <Shield className="w-5 h-5 text-pulso-textMuted" />
        </div>
        <div>
          <p className="font-medium text-pulso-textPrimary">{device || 'Esta sesión'}</p>
          <p className="text-sm text-pulso-textMuted">{location || 'Ubicación actual'} • {time || 'Ahora'}</p>
        </div>
      </div>
      {current ? (
        <Badge variant="success" size="sm">Actual</Badge>
      ) : (
        <Button variant="ghost" size="sm">Cerrar</Button>
      )}
    </div>
  );
}

function NotificationsTab() {
  return (
    <Card variant="hover">
      <CardHeader>
        <h2 className="text-xl font-semibold text-pulso-textPrimary">Notificaciones</h2>
        <p className="text-pulso-textSecondary mt-1">Configura cómo quieres recibir actualizaciones</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <NotificationToggle title="Análisis completado" description="Recibir aviso cuando termine un análisis" defaultChecked />
        <NotificationToggle title="Nuevas recomendaciones" description="Alertas cuando haya mejoras disponibles" defaultChecked />
        <NotificationToggle title="Actualizaciones semanales" description="Resumen semanal de tus métricas" defaultChecked={false} />
        <NotificationToggle title="Novedades del producto" description="Información sobre nuevas funciones" defaultChecked={false} />
      </CardContent>
    </Card>
  );
}

function NotificationToggle({ title, description, defaultChecked }: any) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
      <div>
        <p className="font-medium text-pulso-textPrimary">{title}</p>
        <p className="text-sm text-pulso-textSecondary">{description}</p>
      </div>
      <button
        onClick={() => setChecked(!checked)}
        className={cn('relative w-12 h-7 rounded-full transition-colors', checked ? 'bg-pulso-lime' : 'bg-pulso-border')}
        role="switch"
        aria-checked={checked}
      >
        <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', checked ? 'left-6.5' : 'left-0.5')} />
      </button>
    </div>
  );
}

function DataTab({ onExport }: any) {
  return (
    <div className="space-y-6">
      <Card variant="hover">
        <CardHeader>
          <h2 className="text-xl font-semibold text-pulso-textPrimary">Exportar datos</h2>
          <p className="text-pulso-textSecondary mt-1">Descarga una copia de tus análisis y vídeos</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
            <div>
              <p className="font-medium text-pulso-textPrimary">Exportar todo (JSON)</p>
              <p className="text-sm text-pulso-textSecondary">Incluye análisis, puntuaciones y recomendaciones</p>
            </div>
            <Button variant="primary" onClick={onExport}>
              <Download className="w-4 h-4 mr-2" />
              Descargar
            </Button>
          </div>
          <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
            <div>
              <p className="font-medium text-pulso-textPrimary">Exportar solo análisis (CSV)</p>
              <p className="text-sm text-pulso-textSecondary">Para análisis en Excel/Sheets</p>
            </div>
            <Button variant="secondary">
              <Download className="w-4 h-4 mr-2" />
              Descargar
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card variant="hover">
        <CardHeader>
          <h2 className="text-xl font-semibold text-pulso-textPrimary">Importar datos</h2>
          <p className="text-pulso-textSecondary mt-1">Restaura tus datos desde una copia de seguridad</p>
        </CardHeader>
        <CardContent>
          <Input
            label="Archivo de backup"
            type="file"
            accept=".json"
            helperText="Solo archivos JSON exportados desde PULSO"
          />
          <Button variant="primary" className="mt-4">
            <Upload className="w-4 h-4 mr-2" />
            Importar
          </Button>
        </CardContent>
      </Card>

      <Card variant="hover" className="border-pulso-error/50">
        <CardHeader>
          <h2 className="text-xl font-semibold text-pulso-textPrimary flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-pulso-error" />
            Eliminar todos los datos
          </h2>
          <p className="text-pulso-textSecondary mt-1">Elimina permanentemente tus vídeos, análisis y cuenta</p>
        </CardHeader>
        <CardContent>
          <p className="text-pulso-textSecondary mb-4">Esta acción no se puede deshacer. Se eliminarán:</p>
          <ul className="space-y-2 text-sm text-pulso-textSecondary mb-6">
            <li className="flex items-center gap-2"><Trash2 className="w-4 h-4 text-pulso-error" /> Todos los vídeos subidos</li>
            <li className="flex items-center gap-2"><Trash2 className="w-4 h-4 text-pulso-error" /> Todos los análisis y puntuaciones</li>
            <li className="flex items-center gap-2"><Trash2 className="w-4 h-4 text-pulso-error" /> Tu cuenta y preferencias</li>
          </ul>
          <Button variant="danger" onClick={() => alert('Función simulada - En producción eliminaría la cuenta')}>
            <Trash2 className="w-4 h-4 mr-2" />
            Eliminar mi cuenta y todos los datos
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function AdvancedTab({ onDeleteAccount }: any) {
  return (
    <div className="space-y-6">
      <Card variant="hover">
        <CardHeader>
          <h2 className="text-xl font-semibold text-pulso-textPrimary">Configuración avanzada</h2>
          <p className="text-pulso-textSecondary mt-1">Opciones para usuarios avanzados</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
            <div>
              <p className="font-medium text-pulso-textPrimary">Modo desarrollador</p>
              <p className="text-sm text-pulso-textSecondary">Muestra información de depuración y métricas internas</p>
            </div>
            <button className="relative w-12 h-7 rounded-full bg-pulso-border" role="switch" aria-checked="false">
              <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow" />
            </button>
          </div>

          <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
            <div>
              <p className="font-medium text-pulso-textPrimary">Logs detallados</p>
              <p className="text-sm text-pulso-textSecondary">Guarda logs completos de procesamiento de vídeo</p>
            </div>
            <button className="relative w-12 h-7 rounded-full bg-pulso-lime" role="switch" aria-checked="true">
              <span className="absolute top-0.5 left-6.5 w-5 h-5 rounded-full bg-white shadow" />
            </button>
          </div>

          <div className="flex items-center justify-between p-4 bg-pulso-bgSecondary rounded-xl">
            <div>
              <p className="font-medium text-pulso-textPrimary">Auto-análisis al subir</p>
              <p className="text-sm text-pulso-textSecondary">Inicia el análisis automáticamente tras subir un vídeo</p>
            </div>
            <button className="relative w-12 h-7 rounded-full bg-pulso-border" role="switch" aria-checked="false">
              <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow" />
            </button>
          </div>
        </CardContent>
      </Card>

      <Card variant="hover" className="border-pulso-error/50">
        <CardHeader>
          <h2 className="text-xl font-semibold text-pulso-textPrimary flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-pulso-error" />
            Zona de peligro
          </h2>
          <p className="text-pulso-textSecondary mt-1">Acciones irreversibles</p>
        </CardHeader>
        <CardContent>
          <Button 
            variant="danger" 
            onClick={onDeleteAccount}
            className="w-full"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Eliminar mi cuenta permanentemente
          </Button>
          <p className="text-xs text-pulso-textMuted text-center mt-2">
            Esta acción eliminará todos tus vídeos, análisis y no se puede deshacer.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

import { useState } from 'react';
import { Eye, EyeOff, Shield, Download, Upload, Trash2, Wrench, TrendingUp } from 'lucide-react';